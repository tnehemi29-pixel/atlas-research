import { formatPrice } from '@/lib/utils/format';
import type { ValueRange } from '@/lib/retail/scenarios';

/**
 * Bear-to-bull band of estimated value per share, with the base case and the
 * current price marked on the same scale. Every label sits at its own value.
 * Purely presentational.
 */
export function ValuationRangeBar({ range, price }: { range: ValueRange; price: number | null }) {
  const points = [range.low, range.high, range.base, ...(price !== null ? [price] : [])];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const pad = (max - min) * 0.12 || Math.abs(max) * 0.1 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const pos = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;
  // A narrow band has no room for centered end labels, so they open outward.
  const narrow = (range.high - range.low) / (hi - lo) < 0.25;

  return (
    <div className={price !== null ? 'pt-16' : 'pt-10'}>
      <div className="relative h-3 rounded-full bg-slate-100" aria-hidden>
        <div
          className="absolute inset-y-0 rounded-full bg-emerald-200"
          style={{ left: pos(range.low), width: `calc(${pos(range.high)} - ${pos(range.low)})` }}
        />
        <Marker
          at={pos(range.base)}
          label={`Base ${formatPrice(range.base)}`}
          bar="h-5 bg-emerald-700"
          labelClass="bottom-6"
        />
        {price !== null && (
          <Marker
            at={pos(price)}
            label={`Price ${formatPrice(price)}`}
            bar="h-5 bg-slate-900"
            stem
            labelClass="bottom-11"
          />
        )}
        <EndLabel
          at={pos(range.low)}
          name="Bear"
          value={range.low}
          shift={narrow ? '-translate-x-full text-right' : '-translate-x-1/2 text-center'}
        />
        <EndLabel
          at={pos(range.high)}
          name="Bull"
          value={range.high}
          shift={narrow ? '' : '-translate-x-1/2 text-center'}
        />
      </div>
      <div className="h-11" aria-hidden />
      <p className="sr-only">
        Estimated value ranges from {formatPrice(range.low)} to {formatPrice(range.high)} per share,
        base case {formatPrice(range.base)}
        {price !== null ? `, against a current price of ${formatPrice(price)}` : ''}.
      </p>
    </div>
  );
}

function EndLabel({
  at,
  name,
  value,
  shift,
}: {
  at: string;
  name: string;
  value: number;
  shift: string;
}) {
  return (
    <span
      className={`absolute top-5 whitespace-nowrap text-xs leading-tight text-slate-600 ${shift}`}
      style={{ left: at }}
    >
      {name}
      <span className="block font-medium text-slate-800">{formatPrice(value)}</span>
    </span>
  );
}

function Marker({
  at,
  label,
  bar,
  labelClass,
  stem,
}: {
  at: string;
  label: string;
  bar: string;
  labelClass: string;
  /** Joins the higher label to its marker. */
  stem?: boolean;
}) {
  return (
    <div className="absolute bottom-[-4px] -translate-x-1/2" style={{ left: at }}>
      <div className={`w-1.5 rounded-full ${bar}`} />
      {stem && (
        <span className="absolute bottom-5 left-1/2 h-6 w-px -translate-x-1/2 bg-slate-400" />
      )}
      <span
        className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-slate-800 ${labelClass}`}
      >
        {label}
      </span>
    </div>
  );
}
