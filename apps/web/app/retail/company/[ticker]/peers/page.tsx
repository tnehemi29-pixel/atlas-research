import { loadRetailPeers } from '@/lib/retail/peers';
import { displayCompanyName } from '@/lib/retail/displayName';
import {
  Card,
  CardTitle,
  EmptyState,
  formatPct,
  SourceNote,
  Termed,
  UpsidePill,
} from '@/components/retail/ui';
import { formatMarketCap, formatMultipleOrNM, formatPrice } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export default async function RetailPeersPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase();
  const result = await loadRetailPeers(ticker);

  if (result.status === 'needsMarketData') {
    return (
      <EmptyState title="Peer comparison needs live share prices">
        Comparing valuation multiples needs each company&apos;s current share price and market
        value. No market-data source is connected to this beta yet, so Atlas shows nothing here
        rather than a partial or estimated table.
      </EmptyState>
    );
  }
  if (result.status === 'noPeers') {
    return (
      <EmptyState title="No comparable companies found">
        Atlas looks for companies in the same industry with similar size. None qualified for{' '}
        {ticker}.
      </EmptyState>
    );
  }
  if (result.status === 'unavailable') {
    return (
      <EmptyState title="Peer data is unavailable right now">Try again in a minute.</EmptyState>
    );
  }

  const { comps } = result;
  const rows = [
    { metrics: comps.target, multiples: comps.targetMultiples, isTarget: true },
    ...comps.peers.map((p) => ({ metrics: p.metrics, multiples: p.multiples, isTarget: false })),
  ];
  const evEbitda = comps.impliedValuation.find((r) => r.methodology === 'evToEbitda');

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle tip="comps">What similar companies imply</CardTitle>
        <div className="flex flex-wrap items-baseline gap-3">
          <p className="text-3xl font-semibold tabular-nums">
            {formatPrice(comps.medianImpliedSharePrice)}
          </p>
          {comps.medianImpliedSharePrice !== null && comps.target.price !== null && (
            <UpsidePill value={comps.medianImpliedSharePrice / comps.target.price - 1} />
          )}
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Median of the prices implied by applying peers&apos; median multiples to {ticker}&apos;s
          own numbers.
        </p>
        {evEbitda?.isMeaningful && (
          <SourceNote>
            Example: peers trade at a median {evEbitda.medianMultiple?.toFixed(1)}× EV/EBITDA.
            Applied to {ticker}, that implies {formatPrice(evEbitda.impliedSharePrice)} per share.
          </SourceNote>
        )}
      </Card>
      <Card>
        <CardTitle tip="comps">Peer table</CardTitle>
        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full min-w-[640px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">Company</th>
                <th className="py-2 pl-3 text-right font-medium">
                  <Termed term="marketCap">Market cap</Termed>
                </th>
                <th className="py-2 pl-3 text-right font-medium">
                  <Termed term="revenueGrowth">Sales growth</Termed>
                </th>
                <th className="py-2 pl-3 text-right font-medium">
                  <Termed term="evToEbitda">EV/EBITDA</Termed>
                </th>
                <th className="py-2 pl-3 text-right font-medium">
                  <Termed term="peRatio">P/E</Termed>
                </th>
                <th className="py-2 pl-3 text-right font-medium">
                  <Termed term="evToSales">EV/Sales</Termed>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.metrics.ticker}
                  className={`border-b border-slate-100 last:border-0 ${r.isTarget ? 'bg-emerald-50/60 font-medium' : ''}`}
                >
                  <td className="py-2 pr-3">
                    <span className="text-xs font-semibold text-emerald-700">
                      {r.metrics.ticker}
                    </span>{' '}
                    {displayCompanyName(r.metrics.name)}
                  </td>
                  <td className="py-2 pl-3 text-right">{formatMarketCap(r.metrics.marketCap)}</td>
                  <td className="py-2 pl-3 text-right">{formatPct(r.metrics.revenueGrowth)}</td>
                  <td className="py-2 pl-3 text-right">
                    {formatMultipleOrNM(r.multiples.evToEbitda)}
                  </td>
                  <td className="py-2 pl-3 text-right">
                    {formatMultipleOrNM(r.multiples.peRatio)}
                  </td>
                  <td className="py-2 pl-3 text-right">
                    {formatMultipleOrNM(r.multiples.evToRevenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote>
          Peers picked automatically by industry and size, the same way the Enterprise comps page
          picks them. N/M means the multiple is not meaningful, usually because earnings are
          negative.
        </SourceNote>
      </Card>
    </div>
  );
}
