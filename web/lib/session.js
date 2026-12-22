// Signed session cookie: base64url(payload).base64url(HMAC-SHA256). No database needed.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'ah_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return s;
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data) => b64(createHmac('sha256', secret()).update(data).digest());

export function createSessionToken(sub = 'owner', now = Date.now()) {
  const payload = b64(JSON.stringify({ sub, exp: Math.floor(now / 1000) + SESSION_TTL_SECONDS }));
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token, now = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, mac] = token.split('.');
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac ?? '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > Math.floor(now / 1000) ? data : null;
  } catch {
    return null;
  }
}
