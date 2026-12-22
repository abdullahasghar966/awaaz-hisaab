import './globals.css';
import Link from 'next/link';

export const metadata = { title: 'Awaaz Hisaab', description: 'Voice bookkeeping over WhatsApp: chat simulator and owner dashboard' };

export default function RootLayout({ children }) {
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
