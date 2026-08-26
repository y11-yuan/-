import { env } from 'cloudflare:workers';

const cookieName = 'yy_manager_session';
const encoder = new TextEncoder();

async function signature(expires: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.MANAGER_SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(expires)));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

export async function createManagerCookie() {
  const expires = String(Date.now() + 8 * 60 * 60 * 1000);
  const token = `${expires}.${await signature(expires)}`;
  return `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800`;
}

export function clearManagerCookie() {
  return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function isManagerRequest(request: Request) {
  const cookie = request.headers.get('cookie') || '';
  const token = cookie.split(';').map(value => value.trim()).find(value => value.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token) return false;
  const [expires, supplied] = token.split('.');
  if (!expires || !supplied || Number(expires) <= Date.now()) return false;
  return supplied === await signature(expires);
}

export function passwordMatches(password: string) {
  return Boolean(env.MANAGER_PASSWORD && password === env.MANAGER_PASSWORD);
}
