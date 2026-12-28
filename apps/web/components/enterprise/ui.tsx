import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Shared page furniture for Atlas Enterprise. The soft green band is the same
 * field Enterprise has on the homepage; it bleeds to the window edges from
 * inside any centered <main> (see .page-band in globals.css).
 */
export function PageHeader({
  title,
  children,
  aside,
}: {
  title: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <header className="page-band -mt-12 mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-8 pt-10">
      <div className="min-w-0">
        <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
          {title}
        </h1>
        {children && (
          <div className="text-ink/75 mt-2 max-w-2xl text-[15px] leading-relaxed">{children}</div>
        )}
      </div>
      {aside && <div className="flex shrink-0 items-center gap-3">{aside}</div>}
    </header>
  );
}

/** The heading of one tab on a company page; the company name sits above it. */
export function SectionHeader({
  title,
  children,
  aside,
}: {
  title: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
      <div>
        <h2 className="text-ink font-serif text-2xl font-semibold">{title}</h2>
        {children && (
          <p className="text-ink/70 mt-1 max-w-2xl text-sm leading-relaxed">{children}</p>
        )}
      </div>
      {aside && <div className="flex shrink-0 items-center gap-3 pt-1 text-sm">{aside}</div>}
    </div>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  /** Text color for the value, e.g. gains and losses. */
  tone?: string;
  note?: ReactNode;
}

/** Figures that belong together, on one sheet divided by hairlines. */
export function StatStrip({ items, className = '' }: { items: Stat[]; className?: string }) {
  return (
    <dl
      className={`border-ink/10 bg-ink/10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border lg:grid-cols-4 ${className}`}
    >
      {items.map((s) => (
        <div key={s.label} className="bg-paper px-5 py-4">
          <dt className="text-ink/70 text-sm">{s.label}</dt>
          <dd className={`mt-1 text-2xl font-semibold tabular-nums ${s.tone ?? 'text-ink'}`}>
            {s.value}
          </dd>
          {s.note && <dd className="text-ink/60 mt-0.5 text-xs">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export const primaryButton =
  'bg-accent hover:bg-ink focus-visible:outline-accent inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50';

/** What a page shows before it has anything in it: what will appear, and how
 * to get there. */
export function EmptyPanel({
  title,
  children,
  action,
  secondary,
}: {
  title: string;
  children?: ReactNode;
  action?: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <div className="border-ink/10 bg-paper rounded-xl border px-6 py-10 sm:px-10">
      <p className="text-ink font-serif text-xl font-semibold">{title}</p>
      {children && (
        <div className="text-ink/70 mt-2 max-w-xl text-[15px] leading-relaxed">{children}</div>
      )}
      {(action || secondary) && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          {action && (
            <Link href={action.href} className={primaryButton}>
              {action.label}
            </Link>
          )}
          {secondary && (
            <Link
              href={secondary.href}
              className="text-accent text-sm font-semibold hover:underline"
            >
              {secondary.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
