import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth';
import { getStock } from '@/lib/dal';

export async function GET() {
  const { denied } = await requireSession();
  if (denied) return denied;
  return NextResponse.json({ products: await getStock() });
}
