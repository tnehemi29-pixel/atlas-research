import type { PortfolioSummary as PortfolioSummaryData } from '@/lib/api/portfolio';
import { StatStrip } from '@/components/enterprise/ui';
import { formatCompactCurrency, formatRatioAsPercent } from '@/lib/utils/format';

export function PortfolioSummary({ summary }: { summary: PortfolioSummaryData }) {
  const gain = summary.totalUnrealizedGainLoss;
  const tone = gain === null ? undefined : gain >= 0 ? 'text-emerald-700' : 'text-red-700';

  return (
    <div>
      <StatStrip
        items={[
          { label: 'Market value', value: formatCompactCurrency(summary.totalMarketValue) },
          { label: 'Cost basis', value: formatCompactCurrency(summary.totalCostBasis) },
          { label: 'Unrealized gain or loss', value: formatCompactCurrency(gain), tone },
          { label: 'Return', value: formatRatioAsPercent(summary.totalUnrealizedReturn), tone },
        ]}
      />
      {summary.hasMissingPrices && (
        <p className="text-ink/60 mt-2 text-xs">
          Some holdings are missing a current price — totals reflect only holdings with a known
          price.
        </p>
      )}
    </div>
  );
}
