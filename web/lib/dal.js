import 'server-only';
import { backendJson, dashboardBusinessId } from './backend';

// Data access layer: the only place that holds the backend admin token. It returns just the fields the UI shows,
// never the raw backend rows (which include intent JSON, error text and WhatsApp ids).
const token = () => {
  const t = process.env.ADMIN_TOKEN;
  if (!t) throw new Error('ADMIN_TOKEN is not set');
  return t;
};

export async function getSummary() {
  const id = await dashboardBusinessId(token());
  if (!id) return null;
  const r = await backendJson(`/api/admin/businesses/${id}/summary?period=today`, { token: token() });
  if (!r.ok) return null;
  const { summary: s, balances: b } = r.data;
  return { sales: s.sales, expenses: s.expenses, cash: b.cash, receivables: b.receivables };
}

export async function getStock() {
  const id = await dashboardBusinessId(token());
  if (!id) return [];
  const r = await backendJson(`/api/admin/businesses/${id}/inventory`, { token: token() });
  if (!r.ok) return [];
  return r.data.products.map((p) => ({ id: p.id, name: p.name, stock: p.stock, unit: p.unit, salePrice: p.salePrice }));
}

export async function getMessages(limit = 30) {
  const id = await dashboardBusinessId(token());
  const r = await backendJson(`/api/admin/messages?limit=${limit}${id ? `&businessId=${id}` : ''}`, { token: token() });
  if (!r.ok) return [];
  return r.data.map((m) => ({ id: m.id, direction: m.direction, phone: m.phone, body: m.body ?? m.transcript ?? '', intent: m.intent }));
}
