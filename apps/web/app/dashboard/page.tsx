import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { getResearchFeed } from '@/lib/services/researchFeedService';
import { getEarningsCalendar } from '@/lib/services/earningsCalendarService';
import { getPortfolioDetail } from '@/lib/services/portfolioService';
import { listAlerts } from '@/lib/services/alertService';
import { FeedList } from '@/components/dashboard/FeedList';
import { formatCompactCurrency, formatRatioAsPercent, formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Dashboard · Atlas Research' };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const [feed, calendar, portfolio, alerts] = await Promise.all([
    getResearchFeed(user.id),
    getEarningsCalendar(user.id),
    getPortfolioDetail(user.id),
    listAlerts(user.id),
  ]);

  const upcomingCalendar = calendar.filter((c) => c.expectedDate !== null).slice(0, 5);
  const triggeredAlerts = alerts.filter((a) => a.lastTriggeredAt !== null);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="text-ink font-serif text-3xl font-semibold">
        {user.name ? `Good to see you, ${user.name}` : 'Dashboard'}
      </h1>
      <p className="text-ink/70 mt-2">
        What changed across your watchlists and portfolio since you last looked.
      </p>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <section className="border-ink/10 bg-paper rounded-xl border p-5 lg:col-span-2">
          <h2 className="text-ink font-serif text-xl font-semibold">Research feed</h2>
          <p className="text-ink/60 mt-1 text-sm">
            New filings, calls, research reports, and research changes across everything you follow.
          </p>
          <div className="mt-3">
            {feed.length === 0 ? (
              <div className="border-ink/15 rounded-lg border border-dashed p-5">
                <p className="text-ink font-medium">Nothing here yet</p>
                <p className="text-ink/60 mt-1 text-sm">
                  Follow a few companies and their new filings, calls and research changes will show
                  up here.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <Link
                    href="/watchlists"
                    className="bg-accent hover:bg-ink focus-visible:outline-accent rounded-lg px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Create a watchlist
                  </Link>
                  <Link
                    href="/portfolio"
                    className="text-accent text-sm font-medium hover:underline"
                  >
                    Add portfolio holdings
                  </Link>
                </div>
              </div>
            ) : (
              <FeedList items={feed} emptyMessage="" />
            )}
          </div>
        </section>

        <div className="space-y-6">
          <section className="border-ink/10 bg-paper rounded-xl border p-5">
            <h2 className="text-ink font-serif text-xl font-semibold">Portfolio</h2>
            <p className="text-ink mt-2 text-2xl font-semibold tabular-nums">
              {formatCompactCurrency(portfolio.summary.totalMarketValue)}
            </p>
            <p className="text-ink/60 mt-1 text-sm">
              Unrealized return {formatRatioAsPercent(portfolio.summary.totalUnrealizedReturn)}
            </p>
            <Link
              href="/portfolio"
              className="text-accent mt-3 inline-block text-sm font-medium hover:underline"
            >
              Open portfolio →
            </Link>
          </section>

          <section className="border-ink/10 bg-paper rounded-xl border p-5">
            <h2 className="text-ink font-serif text-xl font-semibold">Upcoming earnings</h2>
            {upcomingCalendar.length === 0 ? (
              <p className="text-ink/60 mt-2 text-sm">No estimated earnings dates yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {upcomingCalendar.map((entry) => (
                  <li key={entry.ticker} className="text-sm">
                    <span className="text-ink font-medium">{entry.ticker}</span>{' '}
                    <span className="text-ink/60">~{formatUpdatedAt(entry.expectedDate)}</span>
                    <span className="text-ink/60 ml-1 text-xs">(est.)</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/earnings-calendar"
              className="text-accent mt-3 inline-block text-sm font-medium hover:underline"
            >
              View full calendar →
            </Link>
          </section>

          <section className="border-ink/10 bg-paper rounded-xl border p-5">
            <h2 className="text-ink font-serif text-xl font-semibold">Triggered alerts</h2>
            {alerts.length > 0 && (
              <p className="text-ink/60 mt-1 text-sm tabular-nums">
                {triggeredAlerts.length} of {alerts.length} alerts triggered
              </p>
            )}
            {triggeredAlerts.length === 0 ? (
              <p className="text-ink/60 mt-2 text-sm">No alerts currently triggered.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {triggeredAlerts.map((alert) => (
                  <li key={alert.id} className="text-ink/70 text-sm">
                    {alert.lastTriggeredSummary}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/alerts"
              className="text-accent mt-3 inline-block text-sm font-medium hover:underline"
            >
              Manage alerts →
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
