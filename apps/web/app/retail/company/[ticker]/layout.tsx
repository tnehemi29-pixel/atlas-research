import type { Metadata } from 'next';
import { displayCompanyName } from '@/lib/retail/displayName';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { CompanyTabs } from '@/components/retail/CompanyTabs';
import { MissingPriceStatus } from '@/components/retail/MissingPriceStatus';
import { EmptyState, RetailBand } from '@/components/retail/ui';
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
      <RetailBand
        title={displayCompanyName(overview.name)}
        chip={
          <span className="rounded bg-emerald-800 px-2 py-0.5 text-sm font-semibold text-emerald-50">
            {ticker}
          </span>
        }
        aside={
          quoteMissing ? (
            <MissingPriceStatus />
          ) : (
            <div className="sm:text-right">
              <p className="text-3xl font-semibold tabular-nums">{formatPrice(overview.price)}</p>
              <p className="mt-1 text-sm tabular-nums text-emerald-100">
                {change !== null && `${formatPercent(change)} today · `}
                Market cap {formatMarketCap(overview.marketCap)}
              </p>
              <p className="text-xs text-emerald-200">
                {overview.stale ? 'Last saved quote' : 'Quote'}{' '}
                {formatUpdatedAt(overview.quoteUpdatedAt)}
              </p>
            </div>
          )
        }
        footer={<CompanyTabs ticker={ticker} />}
      >
        {[overview.exchange, overview.sector, overview.industry].filter(Boolean).join(' · ') ||
          'Sector not reported'}
      </RetailBand>
      {financials?.stale && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Showing saved filings data. The latest refresh from SEC EDGAR did not complete.
        </p>
      )}
      {children}
    </div>
  );
}
