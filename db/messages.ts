import { env } from 'cloudflare:workers';
import { createMessagesCreatedAtIndexSql, createMessagesTableSql } from './schema';

export type StoredMessage = { id: number; name: string | null; content: string; createdAt: string };

async function database() {
  const db = env.DB as D1Database;
  await db.batch([
    db.prepare(createMessagesTableSql),
    db.prepare(createMessagesCreatedAtIndexSql),
  ]);
  return db;
}

export async function listMessages(): Promise<StoredMessage[]> {
  const db = await database();
  const result = await db.prepare('SELECT id, display_name, content, created_at FROM guest_messages ORDER BY created_at DESC LIMIT 30').all<{ id: number; display_name: string | null; content: string; created_at: string }>();
  return result.results.map(row => ({ id: row.id, name: row.display_name, content: row.content, createdAt: row.created_at }));
}

export async function createMessage(name: string | null, content: string): Promise<StoredMessage> {
  const db = await database();
  const createdAt = new Date().toISOString();
  const result = await db.prepare('INSERT INTO guest_messages (display_name, content, created_at) VALUES (?, ?, ?)').bind(name, content, createdAt).run();
  return { id: Number(result.meta.last_row_id), name, content, createdAt };
}

export async function deleteMessage(id: number): Promise<boolean> {
  const db = await database();
  const result = await db.prepare('DELETE FROM guest_messages WHERE id = ?').bind(id).run();
  return Number(result.meta.changes) > 0;
}
