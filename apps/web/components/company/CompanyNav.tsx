'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';

const TABS = [
  { segment: null, label: 'Overview' },
  { segment: 'valuation', label: 'Valuation' },
  { segment: 'comps', label: 'Comparables' },
  { segment: 'filings', label: 'SEC filings' },
  { segment: 'earnings', label: 'Earnings calls' },
  { segment: 'timeline', label: 'Timeline' },
  { segment: 'report', label: 'Report' },
];

/** The company section tabs, rendered once by app/company/[ticker]/layout.tsx. */
export function CompanyNav({ ticker }: { ticker: string }) {
  const current = useSelectedLayoutSegment();
  return (
    <nav aria-label="Company sections" className="-mx-3 mt-6 flex gap-1 overflow-x-auto">
      {TABS.map((tab) => {
        const active = current === tab.segment;
        return (
          <Link
            key={tab.label}
            href={`/company/${ticker}${tab.segment ? `/${tab.segment}` : ''}`}
            aria-current={active ? 'page' : undefined}
            className={`focus-visible:outline-accent shrink-0 border-b-[3px] px-3 pb-3 pt-1 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              active
                ? 'border-accent text-ink'
                : 'text-ink/70 hover:text-ink hover:border-accent/30 border-transparent'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
