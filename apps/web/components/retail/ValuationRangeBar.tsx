import { formatPrice } from '@/lib/utils/format';
import type { ValueRange } from '@/lib/retail/scenarios';

/**
 * Bear-to-bull band of estimated value per share, with the base case and the
 * current price marked on the same scale. Purely presentational.
 */
export function ValuationRangeBar({ range, price }: { range: ValueRange; price: number | null }) {
  const points = [range.low, range.high, range.base, ...(price !== null ? [price] : [])];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const pad = (max - min) * 0.12 || Math.abs(max) * 0.1 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const pos = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;

  return (
    <div className="pt-8">
      <div className="relative h-3 rounded-full bg-slate-100">
        <div
          className="absolute inset-y-0 rounded-full bg-emerald-200"
          style={{ left: pos(range.low), width: `calc(${pos(range.high)} - ${pos(range.low)})` }}
          aria-hidden
        />
        <Marker
          at={pos(range.base)}
          label={`Base ${formatPrice(range.base)}`}
          className="bg-emerald-700"
          top
        />
        {price !== null && (
          <Marker at={pos(price)} label={`Price ${formatPrice(price)}`} className="bg-slate-900" />
        )}
      </div>
      <div className="mt-9 flex justify-between text-xs text-slate-500">
        <span>
          Bear <span className="font-medium text-slate-700">{formatPrice(range.low)}</span>
        </span>
        <span>
          Bull <span className="font-medium text-slate-700">{formatPrice(range.high)}</span>
        </span>
      </div>
      <p className="sr-only">
        Estimated value ranges from {formatPrice(range.low)} to {formatPrice(range.high)} per share,
        base case {formatPrice(range.base)}
        {price !== null ? `, against a current price of ${formatPrice(price)}` : ''}.
      </p>
    </div>
  );
}

function Marker({
  at,
  label,
  className,
  top,
}: {
  at: string;
  label: string;
  className: string;
  top?: boolean;
}) {
  return (
    <div
      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ left: at }}
      aria-hidden
    >
      <div className={`h-5 w-1.5 rounded-full ${className}`} />
      <span
        className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-slate-800 ${
          top ? '-top-6' : 'top-6'
        }`}
      >
        {label}
      </span>
    </div>
  );
}
