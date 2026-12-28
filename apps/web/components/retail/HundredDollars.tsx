import Link from 'next/link';
import type { DollarSplit } from '@/lib/retail/dollarSplit';

const usd = (v: number) => `${v < 0 ? '-' : ''}$${Math.abs(v).toFixed(2)}`;

const FILL = {
  cost: 'bg-slate-300',
  operating: 'bg-slate-500',
  other: 'bg-amber-600',
  profit: 'bg-emerald-700',
} as const;

/** The company page's main figure: what was left of every $100 in sales, and
 * where the rest went. All from the filed income statement. */
export function HundredDollars({
  split,
  company,
  ticker,
}: {
  split: DollarSplit;
  company: string;
  ticker: string;
}) {
  const { profit, priorProfit, parts } = split;
  const change = priorProfit === null ? null : profit - priorProfit;
  return (
    <section
      aria-labelledby="hundred"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_48px_-32px_rgba(6,78,59,0.5)] sm:p-8"
    >
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div>
          <h2 id="hundred" className="text-lg font-semibold leading-snug tracking-tight">
            {profit >= 0
              ? `Of every $100 ${company} sold, this much was profit`
              : `${company} lost this much on every $100 it sold`}
          </h2>
          <p className="mt-2 text-6xl font-semibold tabular-nums tracking-tight text-emerald-800 sm:text-7xl">
            {usd(Math.abs(profit))}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {change !== null && priorProfit !== null && (
              <>
                {Math.abs(change) < 0.005
                  ? 'The same as the year before. '
                  : `${change > 0 ? 'Up' : 'Down'} from ${usd(priorProfit)} the year before. `}
              </>
            )}
            From the {split.basis}.
          </p>
        </div>
        {parts ? (
          <div>
            <div className="flex h-14 gap-0.5 overflow-hidden rounded-lg" aria-hidden>
              {parts.map((p) => (
                <div key={p.key} className={FILL[p.key]} style={{ width: `${p.dollars}%` }} />
              ))}
            </div>
            <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {parts.map((p) => (
                <div key={p.key} className="flex items-baseline justify-between gap-3 text-sm">
                  <dt className="flex items-baseline gap-2 text-slate-700">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-sm ${FILL[p.key]}`}
                      aria-hidden
                    />
                    {p.label}
                  </dt>
                  <dd className="font-semibold tabular-nums">{usd(p.dollars)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-slate-600">
            The filing doesn&apos;t split the rest into costs that add up neatly to $100, so Atlas
            shows only what was left. See the{' '}
            <Link
              href={`/retail/company/${ticker}/financials`}
              className="font-medium text-emerald-700 underline"
            >
              full history
            </Link>
            .
          </p>
        )}
      </div>
    </section>
  );
}
