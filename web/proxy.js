import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/session';

// BASELINE: only the dashboard pages are protected, and only by checking that a cookie exists.
export function proxy(request) {
  if (!request.cookies.get(SESSION_COOKIE)) return NextResponse.redirect(new URL('/login', request.url));
  return NextResponse.next();
}

export const config = { matcher: ['/dashboard/:path*'] };
