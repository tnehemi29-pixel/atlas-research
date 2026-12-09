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
    <nav aria-label="Company sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const href = t.slug ? `${base}/${t.slug}` : base;
          const active = t.slug ? pathname.startsWith(href) : pathname === base;
          return (
            <li key={t.slug || 'overview'}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`-mb-px inline-block border-b-2 px-3 py-2.5 text-sm font-medium ${
                  active
                    ? 'border-emerald-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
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
