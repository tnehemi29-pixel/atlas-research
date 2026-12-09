import Link from 'next/link';
import { GLOSSARY, type GlossaryKey } from '@/lib/retail/glossary';
import { formatCompactCurrency, formatMultiple, formatPrice } from '@/lib/utils/format';
import type { MetricFormat } from '@/lib/retail/insights';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  children,
  tip,
  aside,
}: {
  children: React.ReactNode;
  tip?: GlossaryKey;
  aside?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <h2 className="flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-slate-900">
        {children}
        {tip && <InfoTip term={tip} />}
      </h2>
      {aside}
    </div>
  );
}

/** Small "?" with a plain-language definition on hover or keyboard focus. */
export function InfoTip({ term }: { term: GlossaryKey }) {
  const entry = GLOSSARY[term];
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={`What is ${entry.term}?`}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-emerald-600 hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute left-1/2 top-6 z-30 w-72 -translate-x-1/2 rounded-xl bg-slate-900 p-3 text-left text-xs font-normal leading-relaxed text-slate-100 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <span className="block font-semibold text-white">{entry.term}</span>
        {entry.short}
        {'more' in entry && entry.more ? (
          <span className="mt-1 block text-slate-300">{entry.more}</span>
        ) : null}
      </span>
    </span>
  );
}

/** A ratio (0.153) as "15.3%"; with `signed`, positive values get a "+". */
export function formatPct(
  ratio: number | null,
  opts: { signed?: boolean; digits?: number } = {},
): string {
  if (ratio === null || !Number.isFinite(ratio)) return '—';
  const text = `${(ratio * 100).toFixed(opts.digits ?? 1)}%`;
  return opts.signed && ratio > 0 ? `+${text}` : text;
}

export function formatMetric(value: number | null, format: MetricFormat): string {
  if (value === null) return '—';
  if (format === 'currency') return formatCompactCurrency(value);
  if (format === 'percent') return formatPct(value);
  return formatMultiple(value);
}

export function Price({ value }: { value: number | null }) {
  return <>{formatPrice(value)}</>;
}

export function UpsidePill({ value }: { value: number | null }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {up ? '▲' : '▼'} {formatPct(Math.abs(value))} {up ? 'above' : 'below'} price
    </span>
  );
}

export function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-xs leading-relaxed text-slate-500">{children}</p>;
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
      <p className="font-semibold text-slate-800">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{children}</div>}
      {action && (
        <Link
          href={action.href}
          className="mt-4 inline-flex rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
