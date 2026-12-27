import Link from 'next/link';
import type { ReactNode } from 'react';

interface CompanyNavProps {
  ticker: string;
  /** Company name: when given (the overview tab), a title row sits above the tabs. */
  name?: string;
  /** Extra line under the title (exchange, data status). */
  meta?: ReactNode;
  active: 'overview' | 'valuation' | 'comps' | 'filings' | 'earnings' | 'timeline' | 'report';
}

export function CompanyNav({ ticker, active, name, meta }: CompanyNavProps) {
  const tabs: Array<{
    key: 'overview' | 'valuation' | 'comps' | 'filings' | 'earnings' | 'timeline' | 'report';
    label: string;
    href: string;
  }> = [
    { key: 'overview', label: 'Overview', href: `/company/${ticker}` },
    { key: 'valuation', label: 'Valuation', href: `/company/${ticker}/valuation` },
    { key: 'comps', label: 'Comparables', href: `/company/${ticker}/comps` },
    { key: 'filings', label: 'SEC filings', href: `/company/${ticker}/filings` },
    { key: 'earnings', label: 'Earnings calls', href: `/company/${ticker}/earnings` },
    { key: 'timeline', label: 'Timeline', href: `/company/${ticker}/timeline` },
    { key: 'report', label: 'Report', href: `/company/${ticker}/report` },
  ];

  return (
    <>
      {name && (
        <header className="mb-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-ink font-serif text-3xl font-semibold">{name}</h1>
            <span className="bg-accent-soft text-accent rounded px-2 py-0.5 text-sm font-semibold tabular-nums">
              {ticker}
            </span>
          </div>
          {meta && <div className="text-ink/60 mt-1.5 text-sm">{meta}</div>}
        </header>
      )}
      <nav
        aria-label="Company sections"
        className="border-ink/10 mb-8 flex gap-1 overflow-x-auto border-b"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active === tab.key ? 'page' : undefined}
            className={`focus-visible:outline-accent -mb-px shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 ${
              active === tab.key
                ? 'border-accent text-ink'
                : 'text-ink/60 hover:text-ink border-transparent'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
