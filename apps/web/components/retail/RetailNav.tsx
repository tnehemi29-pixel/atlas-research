'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';
import { logoutUser } from '@/lib/api/auth';
import { track } from '@/lib/retail/track';

const LINKS = [
  { href: '/retail', label: 'Home', exact: true },
  { href: '/retail/explore', label: 'Explore' },
  { href: '/retail/models', label: 'My models' },
  { href: '/retail/learn', label: 'Learn' },
  { href: '/retail/feedback', label: 'Beta survey' },
];

/** Called by the search box only when a result is chosen. */
export function retailCompanyHref(ticker: string): string {
  track('search_select', ticker);
  return `/retail/company/${encodeURIComponent(ticker)}`;
}

export function RetailNav({ userName }: { userName: string | null }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const ticker = pathname.match(/^\/retail\/company\/([^/]+)/)?.[1];

  async function logout() {
    await logoutUser();
    router.push('/retail');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/retail" className="flex shrink-0 items-center gap-2">
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            Atlas <span className="text-emerald-700">Retail</span>
          </span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
            Beta
          </span>
        </Link>

        <nav aria-label="Retail" className="order-3 flex w-full gap-1 overflow-x-auto md:-mx-3">
          {LINKS.map((link) => {
            const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  active
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-4">
          <div className="mr-auto hidden min-w-0 max-w-lg flex-1 md:block lg:ml-4 [&_input]:rounded-full [&_input]:py-2 [&_input]:text-sm">
            <CompanySearch
              placeholder="Search a company or ticker…"
              hrefFor={retailCompanyHref}
              formatName={displayCompanyName}
            />
          </div>
          <Link
            href="/retail/explore"
            className="shrink-0 rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-600 md:hidden"
          >
            Search
          </Link>
          {userName ? (
            <div className="flex shrink-0 items-center gap-4 text-sm">
              <Link
                href="/dashboard"
                className="text-accent hidden font-serif font-semibold hover:underline lg:inline"
              >
                Atlas Enterprise
              </Link>
              <button
                type="button"
                onClick={logout}
                className="text-slate-600 hover:text-slate-900"
              >
                Log out
              </button>
            </div>
          ) : (
            <>
              <Link
                href={`/company/${ticker ?? 'AAPL'}`}
                className="text-accent hidden shrink-0 font-serif text-sm font-semibold hover:underline lg:inline"
              >
                Atlas Enterprise
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(pathname || '/retail')}`}
                className="shrink-0 rounded-full bg-emerald-800 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-900"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
