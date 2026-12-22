import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from './session';

// The real authorization check. proxy.js only redirects; every Route Handler and page calls this itself.
export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

// For Route Handlers: the session, or a 401 response to return.
export async function requireSession() {
  const session = await getSession();
  if (!session) return { session: null, denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  return { session, denied: null };
}
