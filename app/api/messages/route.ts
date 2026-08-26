import { createMessage, listMessages } from '../../../db/messages';

export async function GET() {
  try {
    return Response.json({ messages: await listMessages() });
  } catch {
    return Response.json({ error: '暂时无法读取留言' }, { status: 503 });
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
