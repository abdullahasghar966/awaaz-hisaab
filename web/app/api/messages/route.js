import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth';
import { getMessages } from '@/lib/dal';

// The browser sends only its httpOnly session cookie; the backend token never leaves the server.
export async function GET() {
  const { denied } = await requireSession();
  if (denied) return denied;
  return NextResponse.json(await getMessages());
}
