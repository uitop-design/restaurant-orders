import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Restaurant Orders',
  description: 'Table ordering, kitchen display and daily sales for a small restaurant',
};

const NAV = [
  { href: '/', label: 'Menu' },
  { href: '/kitchen', label: 'Kitchen' },
  { href: '/admin', label: 'Admin' },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <header className="sticky top-0 z-20 h-14 border-b border-slate-800 bg-slate-900 text-white">
          <div className="flex h-full items-center justify-between px-5">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-600 text-sm">
                RO
              </span>
              Restaurant Orders
            </Link>
            <nav className="flex gap-1 text-sm">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
