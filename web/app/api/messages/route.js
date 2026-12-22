import { NextResponse } from 'next/server';
import { backendJson, dashboardBusinessId } from '@/lib/backend';

// BASELINE (insecure): the browser sends the backend admin token (NEXT_PUBLIC_ADMIN_TOKEN) and we pass it on.
export async function GET(request) {
  const token = request.headers.get('x-admin-token');
  const id = await dashboardBusinessId(token);
  const r = await backendJson(`/api/admin/messages?limit=30${id ? `&businessId=${id}` : ''}`, { token });
  return NextResponse.json(r.data, { status: r.status });
}
