import type { Metadata } from 'next';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { RetailNav } from '@/components/retail/RetailNav';
import { BetaInstrumentation } from '@/components/retail/BetaInstrumentation';

export const metadata: Metadata = {
  title: 'Atlas Retail',
  description: 'Company research and valuation for individual investors.',
};

export default async function RetailLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50 font-sans text-slate-900 antialiased">
      <RetailNav userName={user ? (user.name ?? user.email) : null} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {children}
      </main>
      <BetaInstrumentation />
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs leading-relaxed text-slate-500 sm:flex-row sm:justify-between sm:px-6">
          <p className="max-w-2xl">
            Atlas Retail is a research and education tool, not investment advice. Financial figures
            come from companies&apos; SEC filings. Valuations are estimates that depend on the
            assumptions shown next to them.
          </p>
          {user && (
            <Link href="/dashboard" className="shrink-0 hover:text-slate-800">
              Open Atlas Enterprise tools →
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
