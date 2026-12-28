import { EmptyPanel, PageHeader } from '@/components/enterprise/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { getFilingMonitor } from '@/lib/services/filingMonitorService';
import { formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'SEC filings · Atlas Research' };

export default async function FilingsMonitorPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const monitor = await getFilingMonitor(user.id);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader title="SEC filings">
        Recent filings from every company in your watchlists and portfolio. Open one to read
        Atlas&apos;s analysis of it.
      </PageHeader>

      {monitor.length === 0 ? (
        <EmptyPanel
          title="No filings to show yet"
          action={{ href: '/watchlists', label: 'Create a watchlist' }}
          secondary={{ href: '/portfolio', label: 'Add portfolio holdings' }}
        >
          Follow a company and its 10-Ks, 10-Qs and 8-Ks are listed here, newest first.
        </EmptyPanel>
      ) : (
        <ul className="border-ink/10 bg-paper divide-ink/10 divide-y rounded-xl border px-5">
          {monitor.map((entry) => (
            <li key={entry.filingId} className="flex items-center justify-between py-3">
              <div>
                <Link
                  href={`/company/${entry.ticker}/filings/${entry.filingId}`}
                  className="text-ink hover:text-accent font-medium"
                >
                  {entry.ticker}
                </Link>
                <span className="text-ink/60 ml-2 text-sm">{entry.formType}</span>
                <span className="text-ink/60 ml-2 text-xs">
                  {formatUpdatedAt(entry.filingDate)}
                </span>
              </div>
              {entry.isNew && (
                <span className="text-accent bg-accent-soft rounded px-2 py-0.5 text-xs font-medium">
                  New filing
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
