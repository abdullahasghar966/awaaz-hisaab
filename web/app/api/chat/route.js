import { NextResponse } from 'next/server';
import { backendJson } from '@/lib/backend';

// BASELINE (insecure): the request body is trusted and forwarded as-is.
export async function POST(request) {
  const body = await request.json();
  const r = await backendJson('/dev/simulate', { method: 'POST', body: { ...body } });
  return NextResponse.json(r.data, { status: r.status });
}
