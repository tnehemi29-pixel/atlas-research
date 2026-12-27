import type { Metadata } from 'next';
import { displayCompanyName } from '@/lib/retail/displayName';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { CompanyTabs } from '@/components/retail/CompanyTabs';
import { EmptyState } from '@/components/retail/ui';
import { formatMarketCap, formatPercent, formatPrice, formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

interface Props {
  params: { ticker: string };
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${params.ticker.toUpperCase()} · Atlas Retail` };
}

export default async function RetailCompanyLayout({ params, children }: Props) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status === 'notFound') notFound();
  if (result.status === 'unavailable') {
    return (
      <EmptyState
        title="We couldn’t load this company right now"
        action={{ href: '/retail', label: 'Back to home' }}
      >
        The data source did not respond. Try again in a minute.
      </EmptyState>
    );
  }

  const { overview, quoteMissing, financials } = result.data;
  const change = overview.changePercent;
  const ticker = overview.ticker;

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {displayCompanyName(overview.name)}
              </h1>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-sm font-semibold tabular-nums text-emerald-800">
                {ticker}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {[overview.exchange, overview.sector, overview.industry]
                .filter(Boolean)
                .join(' · ') || 'Sector not reported'}
            </p>
          </div>
          <div className="sm:text-right">
            {quoteMissing ? (
              <div>
                <p className="text-sm font-medium text-slate-700">Share price unavailable</p>
                <p className="max-w-xs text-xs text-slate-500">
                  No market-data source is connected, so price-based figures are hidden rather than
                  guessed.
                </p>
              </div>
            ) : (
              <div>
                <p className="text-3xl font-semibold tabular-nums">{formatPrice(overview.price)}</p>
                <p className="text-sm text-slate-500">
                  {change !== null && (
                    <span className={change >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                      {formatPercent(change)} ·{' '}
                    </span>
                  )}
                  Market cap {formatMarketCap(overview.marketCap)}
                </p>
                <p className="text-xs text-slate-400">
                  {overview.stale ? 'Last saved quote' : 'Quote'}{' '}
                  {formatUpdatedAt(overview.quoteUpdatedAt)}
                </p>
              </div>
            )}
          </div>
        </div>
        {financials?.stale && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Showing saved filings data. The latest refresh from SEC EDGAR did not complete.
          </p>
        )}
        <CompanyTabs ticker={ticker} />
      </header>
      {children}
    </div>
  );
}
