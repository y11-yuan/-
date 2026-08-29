const cookieName = 'yy_manager_session';
const encoder = new TextEncoder();
const fallbackPasswordDigest = 'eb5a4adc5439b74fe35da6972405ef5093afb55cc1e888b627acc63b955b82b5';
const fallbackSessionSecret = `yy-manager-session-${fallbackPasswordDigest}`;

async function runtimeEnv() {
  try { return (await import('cloudflare:workers')).env as unknown as Record<string, string>; }
  catch { return process.env as Record<string, string>; }
}

async function signature(expires: string) {
  const env = await runtimeEnv();
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.MANAGER_SESSION_SECRET || fallbackSessionSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(expires)));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

function secureAttribute(request: Request) {
  return new URL(request.url).protocol === 'https:' ? '; Secure' : '';
}

export async function createManagerCookie(request: Request) {
  const expires = String(Date.now() + 8 * 60 * 60 * 1000);
  const token = `${expires}.${await signature(expires)}`;
  return `${cookieName}=${token}; Path=/; HttpOnly${secureAttribute(request)}; SameSite=Lax; Max-Age=28800`;
}

export function clearManagerCookie(request: Request) {
  return `${cookieName}=; Path=/; HttpOnly${secureAttribute(request)}; SameSite=Lax; Max-Age=0`;
}

export async function isManagerRequest(request: Request) {
  const cookie = request.headers.get('cookie') || '';
  const token = cookie.split(';').map(value => value.trim()).find(value => value.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token) return false;
  const [expires, supplied] = token.split('.');
  if (!expires || !supplied || Number(expires) <= Date.now()) return false;
  return supplied === await signature(expires);
}

export async function passwordMatches(password: string) {
  const env = await runtimeEnv();
  if (env.MANAGER_PASSWORD) return password === env.MANAGER_PASSWORD;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(password)));
  const digest = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return digest === fallbackPasswordDigest;
}
