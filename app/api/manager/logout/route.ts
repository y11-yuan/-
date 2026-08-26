import { clearManagerCookie } from '../../../../db/manager-auth';

export async function POST(request: Request) {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearManagerCookie(request) } });
}
