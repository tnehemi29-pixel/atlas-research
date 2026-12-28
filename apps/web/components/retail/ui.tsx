import Link from 'next/link';
import { GLOSSARY, lessonHref, type GlossaryKey } from '@/lib/retail/glossary';
import { formatCompactCurrency, formatMultiple, formatPrice } from '@/lib/utils/format';
import type { MetricFormat } from '@/lib/retail/insights';

/** The green field at the top of every Retail page, edge to edge. */
export function RetailBand({
  title,
  chip,
  children,
  aside,
  footer,
}: {
  title: React.ReactNode;
  chip?: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  /** Sits on the band's bottom edge, e.g. section tabs. */
  footer?: React.ReactNode;
}) {
  return (
    <header
      className={`retail-band -mt-6 pt-8 text-white sm:-mt-8 sm:pt-10 ${footer ? '' : 'pb-9'}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {title}
            </h1>
            {chip}
          </div>
          {children && (
            <div className="mt-2 max-w-2xl leading-relaxed text-emerald-100">{children}</div>
          )}
        </div>
        {aside}
      </div>
      {footer}
    </header>
  );
}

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
      <h2 className="flex items-center gap-1.5 text-lg font-semibold tracking-tight text-slate-900">
        {children}
        {tip && <InfoTip term={tip} />}
      </h2>
      {aside}
    </div>
  );
}

/** Small "?" with a plain-language definition on hover or keyboard focus,
 * and a link to the full lesson. The "?" itself also links to the lesson, so
 * on touch screens (no hover) a tap opens it. */
export function InfoTip({ term }: { term: GlossaryKey }) {
  const entry: { term: string; short: string; more?: string } = GLOSSARY[term];
  return (
    <span className="group relative inline-flex">
      <Link
        href={lessonHref(term)}
        aria-label={`What is ${entry.term}? Open the lesson`}
        data-lesson={term}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-emerald-600 hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        ?
      </Link>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute left-1/2 top-4 z-30 w-72 -translate-x-1/2 pt-2 opacity-0 transition group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100"
      >
        <span className="block rounded-xl bg-slate-900 p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-100 shadow-lg">
          <span className="block font-semibold text-white">{entry.term}</span>
          {entry.short}
          {entry.more ? <span className="mt-1 block text-slate-300">{entry.more}</span> : null}
          <Link
            href={lessonHref(term)}
            className="mt-2 block font-medium text-emerald-300 hover:underline"
          >
            Read the lesson →
          </Link>
        </span>
      </span>
    </span>
  );
}

/** A label followed by its "?" tip, for table headers and list rows. */
export function Termed({ children, term }: { children: React.ReactNode; term?: GlossaryKey }) {
  if (!term) return <>{children}</>;
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <InfoTip term={term} />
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
  const pill = (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {formatPct(Math.abs(value))} {up ? 'above' : 'below'} price
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1">
      {pill}
      <InfoTip term="upside" />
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
    <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 sm:px-10">
      <p className="text-xl font-semibold tracking-tight text-slate-900">{title}</p>
      {children && <div className="mt-2 max-w-xl leading-relaxed text-slate-600">{children}</div>}
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-flex rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
