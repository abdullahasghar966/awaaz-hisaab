'use client';
import { useState } from 'react';

export default function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
    if (res.ok) window.location.assign('/dashboard');
    else setError((await res.json().catch(() => ({}))).error ?? 'Login failed');
  }

  return (
    <form className="row" onSubmit={submit}>
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Log in</button>
      {error ? <span className="error">{error}</span> : null}
    </form>
  );
}
