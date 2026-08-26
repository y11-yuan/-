import { env } from 'cloudflare:workers';
import { createMessage, deleteMessage, listMessages } from '../../../db/messages';

function canManage(request: Request) {
  const userId = request.headers.get('oai-authenticated-user-id');
  return Boolean(userId && env.ADMIN_USER_ID && userId === env.ADMIN_USER_ID);
}

export async function GET(request: Request) {
  try {
    return Response.json({ messages: await listMessages(), canManage: canManage(request) });
  } catch {
    return Response.json({ error: '暂时无法读取留言' }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!canManage(request)) return Response.json({ error: '只有站点管理者可以删除留言' }, { status: 403 });
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: '留言编号无效' }, { status: 400 });
  try {
    const deleted = await deleteMessage(id);
    return deleted ? Response.json({ deleted: true }) : Response.json({ error: '留言不存在' }, { status: 404 });
  } catch {
    return Response.json({ error: '暂时无法删除留言' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { mode?: string; name?: string; content?: string };
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const named = body.mode === 'named';
    const name = named && typeof body.name === 'string' ? body.name.trim() : null;
    if (!content || content.length > 180) return Response.json({ error: '留言内容需为 1–180 个字符' }, { status: 400 });
    if (named && (!name || name.length > 24)) return Response.json({ error: '实名留言请填写 1–24 个字符的名字' }, { status: 400 });
    return Response.json({ message: await createMessage(name, content) }, { status: 201 });
  } catch {
    return Response.json({ error: '留言发送失败，请稍后重试' }, { status: 500 });
  }
}
