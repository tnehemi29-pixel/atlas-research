import type { ReactNode } from 'react';
import type { CompanyOverview } from '@erp/types';
import { CompanyNav } from '@/components/company/CompanyNav';
import { displayCompanyName } from '@/lib/retail/displayName';
import { loadCompanyOverview } from '@/lib/services/companyOverviewCache';
import { formatMarketCap, formatPercent, formatPrice } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

interface Props {
  params: { ticker: string };
  children: ReactNode;
}

/** The company's name, quote and section tabs, on every Enterprise company
 * page. Each page handles its own missing-data states below it. */
export default async function CompanyLayout({ params, children }: Props) {
  const ticker = params.ticker.toUpperCase();
  let overview: CompanyOverview | null | undefined;
  try {
    overview = await loadCompanyOverview(params.ticker);
  } catch {
    overview = undefined;
  }
  // No such company: the page renders its own not-found state.
  if (overview === null) return <>{children}</>;

  const profile = [overview?.exchange, overview?.sector, overview?.industry].filter(Boolean);
  const change = overview?.changePercent ?? null;

  return (
    <>
      <div className="bg-accent-soft print:hidden">
        <div className="mx-auto max-w-6xl px-6 pt-9">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
                  {overview ? displayCompanyName(overview.name) : ticker}
                </h1>
                {overview && (
                  <span className="bg-paper text-accent rounded px-2 py-0.5 text-sm font-semibold">
                    {ticker}
                  </span>
                )}
              </div>
              <p className="text-ink/70 mt-1.5 text-sm">
                {profile.length > 0 ? profile.join(' · ') : 'Sector and industry not reported'}
              </p>
            </div>
            {overview && overview.price !== null ? (
              <div className="sm:text-right">
                <p className="text-ink text-3xl font-semibold tabular-nums">
                  {formatPrice(overview.price)}
                </p>
                <p className="text-ink/70 mt-1 text-sm tabular-nums">
                  {change !== null && (
                    <span className={change >= 0 ? 'text-accent font-medium' : 'text-red-700'}>
                      {formatPercent(change)} today ·{' '}
                    </span>
                  )}
                  Market cap {formatMarketCap(overview.marketCap)}
                  {overview.stale && ' · cached quote'}
                </p>
              </div>
            ) : (
              <div className="max-w-xs sm:text-right">
                <p className="text-ink text-sm font-semibold">Share price unavailable</p>
                <p className="text-ink/70 mt-0.5 text-xs leading-relaxed">
                  {overview
                    ? 'No market-data source is connected, so price-based figures are hidden rather than guessed.'
                    : 'The company profile could not be loaded. Reload the page to try again.'}
                </p>
              </div>
            )}
          </div>
          <CompanyNav ticker={ticker} />
        </div>
      </div>
      {children}
    </>
  );
}
