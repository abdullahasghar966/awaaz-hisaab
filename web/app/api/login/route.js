import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/lib/session';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const digest = (s) => createHash('sha256').update(String(s)).digest();
const LoginBody = z.object({ password: z.string().min(1).max(200) }).strict();

export async function POST(request) {
  // 5 attempts per minute per IP: slows down password guessing.
  const rl = rateLimit(`login:${clientIp(request)}`, { limit: 5, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json({ error: 'Too many login attempts. Try again later.' }, {
      status: 429, headers: { 'Retry-After': String(rl.retryAfter) },
    });
  }
  const parsed = LoginBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const expected = process.env.OWNER_PASSWORD ?? '';
  if (!expected || !timingSafeEqual(digest(parsed.data.password), digest(expected))) {
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
