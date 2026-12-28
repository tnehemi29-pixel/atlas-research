import { PageHeader } from '@/components/enterprise/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { BacktestWorkspace } from '@/components/research-backtest/BacktestWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Historical backtesting · Atlas Research' };

export default async function ResearchBacktestPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        title="Backtesting"
        aside={
          <Link
            href="/research-backtest/methodology"
            className="text-accent text-sm font-semibold hover:underline"
          >
            Methodology →
          </Link>
        }
      >
        Test whether Atlas&apos;s signals, valuations and research events would have been useful in
        the past, using only what was known at each point in time. It is a validation tool, not an
        automated trading system.
      </PageHeader>

      <BacktestWorkspace />
    </main>
  );
}
