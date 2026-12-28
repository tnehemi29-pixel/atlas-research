import type { CompanyOverview } from '@erp/types';
import { formatPrice, formatUpdatedAt } from '@/lib/utils/format';

function rangePositionPercent(
  price: number | null,
  low: number | null,
  high: number | null,
): number | null {
  if (price === null || low === null || high === null || high <= low) return null;
  const clamped = Math.min(Math.max(price, low), high);
  return ((clamped - low) / (high - low)) * 100;
}

/** Where today's price sits between the 52-week low and high. */
export function PriceRange({ overview }: { overview: CompanyOverview }) {
  const position = rangePositionPercent(overview.price, overview.yearLow, overview.yearHigh);
  return (
    <section className="border-ink/10 bg-paper mt-6 rounded-xl border px-6 py-5">
      <div className="text-ink/80 flex items-center justify-between text-sm tabular-nums">
        <span>52-week low {formatPrice(overview.yearLow)}</span>
        <span>52-week high {formatPrice(overview.yearHigh)}</span>
      </div>
      <div className="bg-accent-soft relative mt-3 h-2 rounded-full">
        {position !== null && (
          <span
            aria-hidden
            className="border-paper bg-accent absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow"
            style={{ left: `${position}%` }}
          />
        )}
      </div>
      <p className="text-ink/60 mt-3 text-xs">
        Updated {formatUpdatedAt(overview.quoteUpdatedAt)}
        {overview.stale && ' · live refresh failed, showing the saved quote'}
      </p>
    </section>
  );
}
