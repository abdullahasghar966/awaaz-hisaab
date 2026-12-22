'use client';
import { useState } from 'react';

export default function Chat() {
  const [phone, setPhone] = useState('923001234567');
  const [text, setText] = useState('');
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const mine = { who: 'me', text };
    setLog((l) => [...l, mine]);
    setText('');
    setBusy(true);
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: phone, text: mine.text }) });
      const data = await res.json();
      if (!res.ok) setLog((l) => [...l, { who: 'bot', text: data.error ?? 'Request failed', meta: `HTTP ${res.status}` }]);
      else setLog((l) => [...l, ...(data.replies ?? []).map((r) => ({ who: 'bot', text: r.text, meta: `${r.key} | ${data.intent ?? ''}` }))]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <form className="row" onSubmit={send}>
        <label className="muted" htmlFor="phone">Phone</label>
        <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="grow" id="text" placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} dir="auto" />
        <button type="submit" disabled={busy}>Send</button>
      </form>
      <div className="chat">
        {log.map((m, i) => (
          <div key={i} className={`bubble ${m.who}`} dir="auto">
            {m.text}
            {m.meta ? <div className="meta">{m.meta}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
