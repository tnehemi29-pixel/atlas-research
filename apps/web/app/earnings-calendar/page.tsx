import { EmptyPanel, PageHeader } from '@/components/enterprise/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { getEarningsCalendar } from '@/lib/services/earningsCalendarService';
import { formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Earnings calendar · Atlas Research' };

export default async function EarningsCalendarPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const calendar = await getEarningsCalendar(user.id);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader title="Earnings calendar">
        Estimated earnings dates for the companies you follow. Atlas has no live calendar source, so
        each date is worked out from the company&apos;s own reporting history and labeled as an
        estimate.
      </PageHeader>

      {calendar.length === 0 ? (
        <EmptyPanel
          title="No companies followed yet"
          action={{ href: '/watchlists', label: 'Create a watchlist' }}
          secondary={{ href: '/portfolio', label: 'Add portfolio holdings' }}
        >
          Follow a company and its next expected report date appears here.
        </EmptyPanel>
      ) : (
        <div className="border-ink/10 bg-paper overflow-x-auto rounded-xl border px-5">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-ink/10 border-b text-left">
                <th className="text-ink/60 py-2 pr-3 text-xs font-medium">Ticker</th>
                <th className="text-ink/60 py-2 pr-3 text-xs font-medium">Company</th>
                <th className="text-ink/60 px-2 py-2 text-left text-xs font-medium">
                  Expected date
                </th>
                <th className="text-ink/60 px-2 py-2 text-left text-xs font-medium">Followed in</th>
              </tr>
            </thead>
            <tbody>
              {calendar.map((entry) => (
                <tr key={entry.ticker} className="border-ink/5 border-b last:border-0">
                  <td className="py-2 pr-3 font-medium">
                    <Link href={`/company/${entry.ticker}`} className="text-accent hover:underline">
                      {entry.ticker}
                    </Link>
                  </td>
                  <td className="text-ink/70 py-2 pr-3">{entry.name}</td>
                  <td className="px-2 py-2">
                    {entry.expectedDate ? (
                      <>
                        <span className="text-ink">{formatUpdatedAt(entry.expectedDate)}</span>
                        <span className="text-ink/60 ml-1 text-xs">(estimate)</span>
                      </>
                    ) : (
                      <span className="text-ink/60 text-xs">No prior call on record</span>
                    )}
                    <p className="text-ink/60 mt-0.5 text-xs">{entry.basis}</p>
                  </td>
                  <td className="text-ink/60 px-2 py-2 text-xs">
                    {entry.followedIn.map((s) => s.label).join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
