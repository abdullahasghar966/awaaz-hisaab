'use client';
import { useEffect, useState } from 'react';

// Message text is user input (WhatsApp messages), so it is rendered as text: React escapes it.
export default function MessageLog() {
  const [rows, setRows] = useState([]);
  async function load() {
    const res = await fetch('/api/messages');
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
              <td className="msg-body">{m.body}</td>
              <td>{m.intent ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
