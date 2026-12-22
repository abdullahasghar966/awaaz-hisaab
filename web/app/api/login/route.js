import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/lib/session';

const digest = (s) => createHash('sha256').update(String(s)).digest();

export async function POST(request) {
  const { password } = await request.json().catch(() => ({}));
  const expected = process.env.OWNER_PASSWORD ?? '';
  if (!expected || !timingSafeEqual(digest(password ?? ''), digest(expected))) {
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
