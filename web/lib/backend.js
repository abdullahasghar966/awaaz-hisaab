// Calls to the Awaaz Hisaab Express backend.
export function backendUrl(path) {
  return `${(process.env.BACKEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '')}${path}`;
}

export async function backendJson(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(backendUrl(path), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

// The dashboard business: the one owned by DASHBOARD_PHONE.
export async function dashboardBusinessId(token) {
  const r = await backendJson('/api/admin/businesses', { token });
  if (!r.ok) return null;
  const phone = process.env.DASHBOARD_PHONE ?? '923001234567';
  return (r.data.find((b) => b.ownerPhone === phone) ?? r.data[0])?.id ?? null;
}
