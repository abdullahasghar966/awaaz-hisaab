'use client';
import { useEffect, useState } from 'react';

// BASELINE (insecure): the backend admin token is shipped to the browser, and message text is rendered as HTML.
export default function MessageLog() {
  const [rows, setRows] = useState([]);
  async function load() {
    const res = await fetch('/api/messages', { headers: { 'x-admin-token': process.env.NEXT_PUBLIC_ADMIN_TOKEN } });
    setRows(res.ok ? await res.json() : []);
  }
  useEffect(() => { load(); }, []);
  return (
    <div className="card">
      <div className="row"><h2>Messages</h2><button className="ghost" onClick={load}>Refresh</button></div>
      <table>
        <thead><tr><th>Dir</th><th>Phone</th><th>Message</th><th>Intent</th></tr></thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td>{m.direction}</td>
              <td>{m.phone}</td>
              <td dangerouslySetInnerHTML={{ __html: String(m.body ?? m.transcript ?? '').replace(/\n/g, '<br>') }} />
              <td>{m.intent ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
