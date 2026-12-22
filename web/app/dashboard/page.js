import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getSummary } from '@/lib/dal';
import StockPanel from './StockPanel';
import MessageLog from './MessageLog';

const rs = (n) => `Rs ${new Intl.NumberFormat('en-IN').format(n ?? 0)}`;

export default async function Dashboard() {
  // Checked here as well as in proxy.js: a proxy bypass (CVE-2025-29927) or a matcher mistake must not expose data.
  if (!(await getSession())) redirect('/login');
  const s = await getSummary();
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
          <div className="stat"><span className="muted">Cash</span><b>{rs(s.cash)}</b></div>
          <div className="stat"><span className="muted">Owed to you</span><b>{rs(s.receivables)}</b></div>
        </div>
      ) : <p className="muted">No business yet. Send a message from the Chat page first.</p>}
      <StockPanel />
      <MessageLog />
    </>
  );
}
