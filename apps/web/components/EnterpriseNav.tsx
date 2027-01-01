'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';
import { LogoutButton } from './LogoutButton';

/* `wide`: shown in the bar only on large screens; on phones these move into
   the More menu so nothing is hidden off the edge of a scrolling row. */
const PRIMARY = [
  { href: '/dashboard', label: 'Dashboard', wide: false },
  { href: '/watchlists', label: 'Watchlists', wide: false },
  { href: '/portfolio', label: 'Portfolio', wide: false },
  { href: '/research-feed', label: 'Research feed', wide: true },
  { href: '/investment-cases', label: 'Investment cases', wide: true },
  { href: '/filings', label: 'SEC filings', wide: true },
];

const MORE = [
  { href: '/earnings-calendar', label: 'Earnings calendar' },
  { href: '/alerts', label: 'Alerts' },
  { href: '/reports', label: 'Reports' },
  { href: '/research-backtest', label: 'Backtest' },
  { href: '/integrity', label: 'Research integrity' },
  { href: '/workspace', label: 'Workspace' },
];

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Signed-in Enterprise header: company search and a switch to Atlas Retail,
 * then the main sections with the rest under "More". */
export function EnterpriseNav({ userLabel }: { userLabel: string }) {
  const pathname = usePathname() ?? '';
  const moreRef = useRef<HTMLDetailsElement>(null);
  const moreActive = MORE.some((l) => isActive(pathname, l.href));
  const wideActive = PRIMARY.some((l) => l.wide && isActive(pathname, l.href));

  // Close the "More" menu after navigating or on an outside click.
  useEffect(() => {
    if (moreRef.current) moreRef.current.open = false;
  }, [pathname]);
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const el = moreRef.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const link = (active: boolean) =>
    `shrink-0 rounded-md px-2 py-1.5 text-sm max-[374px]:px-1 xl:px-2.5 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
      active ? 'bg-accent-soft text-accent' : 'text-ink/70 hover:text-ink hover:bg-ink/5'
    }`;

  return (
    <header className="border-ink/10 bg-paper sticky top-0 z-40 border-b">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-6 py-2.5">
        <Link href="/dashboard" className="flex shrink-0 items-baseline gap-1.5">
          <span className="text-ink font-serif text-lg font-semibold">Atlas</span>
          <span className="text-ink/60 font-serif text-lg">Enterprise</span>
        </Link>

        <div className="hidden min-w-0 max-w-lg flex-1 md:block lg:ml-4 [&_input]:py-2 [&_input]:text-sm">
          <CompanySearch
            placeholder="Search a company or ticker…"
            formatName={displayCompanyName}
          />
        </div>

        <nav
          aria-label="Primary"
          className="order-3 -mx-2 flex w-full min-w-0 items-center gap-0.5"
        >
          <div className="flex shrink-0 items-center gap-0.5">
            {PRIMARY.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? 'page' : undefined}
                  className={`${link(active)} ${l.wide ? 'hidden lg:inline-flex' : ''}`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
          <details ref={moreRef} className="relative shrink-0">
            <summary
              className={`${link(moreActive)} ${wideActive ? 'max-lg:bg-accent-soft max-lg:text-accent' : ''} flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}
            >
              More
              <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </summary>
            <div className="border-ink/10 bg-paper absolute right-0 top-full z-50 mt-1.5 w-56 rounded-lg border p-1.5 shadow-[0_16px_40px_-16px_rgba(20,24,28,0.35)] sm:left-0 sm:right-auto">
              <p className="border-ink/10 text-ink/60 mb-1.5 truncate border-b px-2.5 pb-2 pt-1 text-xs">
                Signed in as {userLabel}
              </p>
              {PRIMARY.filter((l) => l.wide).map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    aria-current={active ? 'page' : undefined}
                    className={`block lg:hidden ${link(active)}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
              {MORE.map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    aria-current={active ? 'page' : undefined}
                    className={`block ${link(active)}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </div>
          </details>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-4 text-sm">
          <Link
            href="/retail"
            className="font-medium text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            Atlas Retail
          </Link>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
