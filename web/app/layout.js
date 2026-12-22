import './globals.css';
import Link from 'next/link';
import { connection } from 'next/server';

export const metadata = { title: 'Awaaz Hisaab', description: 'Voice bookkeeping over WhatsApp: chat simulator and owner dashboard' };

// Rendered per request so Next.js can put the CSP nonce from proxy.js on its scripts.
export default async function RootLayout({ children }) {
  await connection();
  return (
    <html lang="en">
      <body>
        <header className="top">
          <span className="brand">Awaaz Hisaab</span>
          <Link href="/">Chat</Link>
          <Link href="/dashboard">Dashboard</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
