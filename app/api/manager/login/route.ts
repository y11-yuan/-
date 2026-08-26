import { createManagerCookie, passwordMatches } from '../../../../db/manager-auth';

export async function POST(request: Request) {
  try {
    const body = await request.json() as { password?: string };
    if (!await passwordMatches(typeof body.password === 'string' ? body.password : '')) return Response.json({ error: '密码不正确' }, { status: 401 });
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': await createManagerCookie(request) } });
  } catch {
    return Response.json({ error: '登录失败，请稍后重试' }, { status: 500 });
  }
}
