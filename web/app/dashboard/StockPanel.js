'use client';
import { useEffect, useState } from 'react';

export default function StockPanel() {
  const [data, setData] = useState(null);
  useEffect(() => { fetch('/api/stock').then((r) => r.json()).then(setData).catch(() => setData({ products: [] })); }, []);
  return (
    <div className="card">
      <h2>Stock</h2>
      {!data ? <p className="muted">Loading...</p> : (
        <table>
          <thead><tr><th>Item</th><th className="num">In stock</th><th>Unit</th><th className="num">Rate</th></tr></thead>
          <tbody>
            {(data.products ?? []).map((p) => (
              <tr key={p.id}><td>{p.name}</td><td className="num">{p.stock}</td><td>{p.unit}</td><td className="num">{p.salePrice ?? ''}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
