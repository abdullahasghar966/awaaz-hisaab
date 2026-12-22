import { backendJson, dashboardBusinessId } from '@/lib/backend';
import StockPanel from './StockPanel';
import MessageLog from './MessageLog';

export const dynamic = 'force-dynamic';

const rs = (n) => `Rs ${new Intl.NumberFormat('en-IN').format(n ?? 0)}`;

export default async function Dashboard() {
  const token = process.env.ADMIN_TOKEN;
  const id = await dashboardBusinessId(token);
  const summary = id ? (await backendJson(`/api/admin/businesses/${id}/summary?period=today`, { token })).data : null;
  const s = summary?.summary;
  return (
    <>
      <div className="row">
        <h1>Dashboard</h1>
        <form action="/api/logout" method="post"><button className="ghost" type="submit">Log out</button></form>
      </div>
      {s ? (
        <div className="card stats">
          <div className="stat"><span className="muted">Sales today</span><b>{rs(s.sales)}</b></div>
          <div className="stat"><span className="muted">Expenses</span><b>{rs(s.expenses)}</b></div>
          <div className="stat"><span className="muted">Cash</span><b>{rs(summary.balances.cash)}</b></div>
          <div className="stat"><span className="muted">Owed to you</span><b>{rs(summary.balances.receivables)}</b></div>
        </div>
      ) : <p className="muted">No business yet. Send a message from the Chat page first.</p>}
      <StockPanel />
      <MessageLog />
    </>
  );
}
