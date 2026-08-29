import { createMessagesCreatedAtIndexSql, createMessagesTableSql } from './schema';

export type StoredMessage = { id: number; name: string | null; content: string; createdAt: string };

const redisMessagesKey = 'yy:guest-messages';
const redisIdKey = 'yy:guest-messages:id';

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function redisCommand<T>(command: Array<string | number>): Promise<T> {
  const config = redisConfig();
  if (!config) throw new Error('Redis is not configured');
  const response = await fetch(config.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  const payload = await response.json() as { result?: T; error?: string };
  if (!response.ok || payload.error) throw new Error(payload.error || 'Redis request failed');
  return payload.result as T;
}

async function listRedisMessages(): Promise<StoredMessage[]> {
  const members = await redisCommand<string[]>(['ZREVRANGE', redisMessagesKey, 0, 29]);
  return (members || []).flatMap(member => {
    try { return [JSON.parse(member) as StoredMessage]; }
    catch { return []; }
  });
}

async function database(): Promise<D1Database | null> {
  let db: D1Database | undefined;
  try { db = ((await import('cloudflare:workers')).env as unknown as { DB?: D1Database }).DB; }
  catch { return null; }
  if (!db) return null;
  await db.batch([
    db.prepare(createMessagesTableSql),
    db.prepare(createMessagesCreatedAtIndexSql),
  ]);
  return db;
}

export async function listMessages(): Promise<StoredMessage[]> {
  const db = await database();
  if (!db && redisConfig()) return listRedisMessages();
  if (!db) return loadPreviewMessages();
  const result = await db.prepare('SELECT id, display_name, content, created_at FROM guest_messages ORDER BY created_at DESC LIMIT 30').all<{ id: number; display_name: string | null; content: string; created_at: string }>();
  return result.results.map(row => ({ id: row.id, name: row.display_name, content: row.content, createdAt: row.created_at }));
}

export async function createMessage(name: string | null, content: string): Promise<StoredMessage> {
  const db = await database();
  if (!db && redisConfig()) {
    const id = Number(await redisCommand<number>(['INCR', redisIdKey]));
    const message = { id, name, content, createdAt: new Date().toISOString() };
    await redisCommand<number>(['ZADD', redisMessagesKey, Date.now(), JSON.stringify(message)]);
    return message;
  }
  if (!db) { const message = { id: Date.now(), name, content, createdAt: new Date().toISOString() }; const messages = await loadPreviewMessages(); messages.unshift(message); await savePreviewMessages(messages); return message; }
  const createdAt = new Date().toISOString();
  const result = await db.prepare('INSERT INTO guest_messages (display_name, content, created_at) VALUES (?, ?, ?)').bind(name, content, createdAt).run();
  return { id: Number(result.meta.last_row_id), name, content, createdAt };
}

export async function deleteMessage(id: number): Promise<boolean> {
  const db = await database();
  if (!db && redisConfig()) {
    const message = (await listRedisMessages()).find(item => item.id === id);
    if (!message) return false;
    return Number(await redisCommand<number>(['ZREM', redisMessagesKey, JSON.stringify(message)])) > 0;
  }
  if (!db) { const messages = await loadPreviewMessages(); const index = messages.findIndex(message => message.id === id); if (index < 0) return false; messages.splice(index, 1); await savePreviewMessages(messages); return true; }
  const result = await db.prepare('DELETE FROM guest_messages WHERE id = ?').bind(id).run();
  return Number(result.meta.changes) > 0;
}

async function previewFile() {
  const path = await import('node:path');
  return path.join(process.cwd(), '.preview-data', 'messages.json');
}

async function loadPreviewMessages(): Promise<StoredMessage[]> {
  const fs = await import('node:fs/promises');
  try {
    const parsed = JSON.parse(await fs.readFile(await previewFile(), 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function savePreviewMessages(messages: StoredMessage[]) {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const file = await previewFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(messages, null, 2), 'utf8');
  await fs.rename(temporary, file);
}
