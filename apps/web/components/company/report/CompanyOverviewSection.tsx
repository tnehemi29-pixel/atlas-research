import type { ResearchCompanyOverview } from '@/lib/research/types';
import { formatCompactCurrency, formatPrice } from '@/lib/utils/format';
import { NarrativeSection } from './NarrativeSection';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink/60 text-xs font-medium">{label}</dt>
      <dd className="text-ink text-sm">{value}</dd>
    </div>
  );
}

export function CompanyOverviewSection({
  overview,
  narrative,
}: {
  overview: ResearchCompanyOverview;
  narrative: { text: string; source_ids: number[] };
}) {
  return (
    <NarrativeSection
      id="company-overview"
      title="Company overview"
      data={narrative}
      extra={
        <dl className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          <Fact label="Ticker" value={overview.ticker} />
          <Fact label="Sector" value={overview.sector ?? 'Unavailable'} />
          <Fact label="Industry" value={overview.industry ?? 'Unavailable'} />
          <Fact label="Exchange" value={overview.exchange ?? 'Unavailable'} />
          <Fact label="Price" value={formatPrice(overview.price)} />
          <Fact label="Market cap" value={formatCompactCurrency(overview.marketCap)} />
          <Fact label="Enterprise value" value={formatCompactCurrency(overview.enterpriseValue)} />
          <Fact
            label="52-Week Range"
            value={`${formatPrice(overview.yearLow)} – ${formatPrice(overview.yearHigh)}`}
          />
        </dl>
      }
    />
  );
}
