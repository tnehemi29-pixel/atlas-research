import type { FinancialPeriodData } from '@erp/types';
import { growthRate, operatingMargin, safeDivide } from '@/lib/analytics/ratios';
import { formatCompactCurrency, formatDate, formatRatioAsPercent } from '@/lib/utils/format';

interface Row {
  label: string;
  get: (p: FinancialPeriodData) => number | null;
  /** Ratios are compared in percentage points, amounts in percent growth. */
  ratio?: boolean;
}

const ROWS: Row[] = [
  { label: 'Revenue', get: (p) => p.incomeStatement.revenue },
  { label: 'Operating income', get: (p) => p.incomeStatement.operatingIncome },
  {
    label: 'Operating margin',
    get: (p) => operatingMargin(p.incomeStatement.operatingIncome, p.incomeStatement.revenue),
    ratio: true,
  },
  { label: 'Net income', get: (p) => p.incomeStatement.netIncome },
  { label: 'Free cash flow', get: (p) => p.cashFlow.freeCashFlow },
  {
    label: 'Free cash flow margin',
    get: (p) => safeDivide(p.cashFlow.freeCashFlow, p.incomeStatement.revenue),
    ratio: true,
  },
];

function changeText(row: Row, now: number | null, before: number | null): string {
  if (now === null || before === null) return '—';
  if (row.ratio) {
    const points = (now - before) * 100;
    return `${points > 0 ? '+' : ''}${points.toFixed(1)} pts`;
  }
  return formatRatioAsPercent(growthRate(now, before));
}

/** One bar per year on a shared zero line; a missing year leaves its slot empty. */
function YearBars({
  label,
  values,
  years,
}: {
  label: string;
  values: (number | null)[];
  years: number[];
}) {
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return <span className="text-ink/60">—</span>;
  const top = Math.max(0, ...known);
  const bottom = Math.min(0, ...known);
  const span = top - bottom || 1;
  const H = 28;
  const zero = (top / span) * H;
  const text = values
    .map(
      (v, i) =>
        `${years[i]}: ${v === null ? 'not reported' : Math.abs(v) < 1 ? `${(v * 100).toFixed(1)}%` : formatCompactCurrency(v)}`,
    )
    .join(', ');
  return (
    <svg role="img" width={values.length * 16 - 4} height={H} className="inline-block">
      <title>{`${label} by fiscal year. ${text}`}</title>
      {values.map((v, i) => {
        if (v === null) return null;
        const h = Math.max(1.5, (Math.abs(v) / span) * H);
        return (
          <rect
            key={years[i]}
            x={i * 16}
            y={v >= 0 ? zero - h : zero}
            width={12}
            height={h}
            rx={1.5}
            className={
              v < 0 ? 'fill-red-700' : i === values.length - 1 ? 'fill-accent' : 'fill-accent/30'
            }
          />
        );
      })}
    </svg>
  );
}

/** The latest annual report's headline figures against the year before. */
export function FiledFigures({ periods }: { periods: FinancialPeriodData[] }) {
  const annual = periods
    .filter((p) => p.periodType === 'annual')
    .sort((a, b) => a.fiscalYear - b.fiscalYear)
    .slice(-5);
  const latest = annual[annual.length - 1];
  const prior = annual[annual.length - 2];
  if (!latest) return null;
  const years = annual.map((p) => p.fiscalYear);

  return (
    <section className="border-ink/10 bg-paper overflow-hidden rounded-xl border shadow-[0_24px_48px_-32px_rgba(20,24,28,0.35)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-6 pb-4 pt-5">
        <h2 className="text-ink font-serif text-2xl font-semibold">
          Fiscal {latest.fiscalYear}, as filed
        </h2>
        <p className="text-ink/70 text-sm">
          {latest.filingType ?? 'Annual report'}
          {latest.filingDate ? ` filed ${formatDate(latest.filingDate)}` : ''}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[15px] tabular-nums">
          <thead>
            <tr className="border-ink/10 text-ink/70 border-y text-sm">
              <th scope="col" className="px-6 py-2 text-left font-medium">
                <span className="sr-only">Figure</span>
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right font-medium last:pr-6 max-sm:[&:nth-child(3)]:pr-5"
              >
                FY{latest.fiscalYear}
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right font-medium last:pr-6 max-sm:[&:nth-child(3)]:pr-5"
              >
                {prior ? `vs FY${prior.fiscalYear}` : 'Change'}
              </th>
              <th scope="col" className="hidden px-6 py-2 text-right font-medium sm:table-cell">
                {annual.length} years
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const now = row.get(latest);
              const before = prior ? row.get(prior) : null;
              const down = now !== null && before !== null && now < before;
              return (
                <tr key={row.label} className="border-ink/10 border-b last:border-0">
                  <th scope="row" className="text-ink/80 px-5 py-3 text-left font-normal sm:px-6">
                    {row.label}
                  </th>
                  <td className="text-ink px-3 py-3 text-right text-lg font-semibold">
                    {row.ratio
                      ? now === null
                        ? '—'
                        : `${(now * 100).toFixed(1)}%`
                      : formatCompactCurrency(now)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right max-sm:pr-5 ${down ? 'text-red-700' : 'text-ink/80'}`}
                  >
                    {changeText(row, now, before)}
                  </td>
                  <td className="hidden px-6 py-2 text-right sm:table-cell">
                    <YearBars label={row.label} values={annual.map(row.get)} years={years} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
