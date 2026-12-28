'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { slug: '', label: 'Overview' },
  { slug: 'financials', label: 'Financials' },
  { slug: 'valuation', label: 'Valuation' },
  { slug: 'believe', label: 'What you have to believe' },
  { slug: 'peers', label: 'Peers' },
  { slug: 'risks', label: 'Risks' },
  { slug: 'ask', label: 'Ask AI' },
];

export function CompanyTabs({ ticker }: { ticker: string }) {
  const pathname = usePathname() ?? '';
  const base = `/retail/company/${ticker}`;
  return (
    <nav aria-label="Company sections" className="-mx-3 mt-7 overflow-x-auto">
      <ul className="flex min-w-max gap-1">
        {TABS.map((t) => {
          const href = t.slug ? `${base}/${t.slug}` : base;
          const active = t.slug ? pathname.startsWith(href) : pathname === base;
          return (
            <li key={t.slug || 'overview'}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`inline-block border-b-[3px] px-3 pb-3 pt-1 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${
                  active
                    ? 'border-white text-white'
                    : 'border-transparent text-emerald-100 hover:border-emerald-600 hover:text-white'
                }`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
