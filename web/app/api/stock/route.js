import { NextResponse } from 'next/server';
import { backendJson, dashboardBusinessId } from '@/lib/backend';

// BASELINE (insecure): "only the dashboard calls this, and the dashboard is protected by proxy.js".
export async function GET() {
  const token = process.env.ADMIN_TOKEN;
  const id = await dashboardBusinessId(token);
  if (!id) return NextResponse.json({ products: [], movements: [] });
  const r = await backendJson(`/api/admin/businesses/${id}/inventory`, { token });
  return NextResponse.json(r.data, { status: r.status });
}
