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

  async function logout() {
    await logoutUser();
    router.push('/retail');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/retail" className="flex shrink-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-sm font-bold text-white">
            A
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">
            Atlas <span className="font-normal text-slate-500">Retail</span>
          </span>
          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
            Beta
          </span>
        </Link>

        <nav
          aria-label="Retail"
          className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto"
        >
          {LINKS.map((link) => {
            const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-3 sm:max-w-sm">
          <div className="hidden min-w-0 flex-1 md:block [&_input]:rounded-full [&_input]:py-2 [&_input]:text-sm">
            <CompanySearch
              placeholder="Search a company…"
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
            <div className="flex shrink-0 items-center gap-3 text-sm">
              <span className="hidden text-slate-500 lg:inline">{userName}</span>
              <button
                type="button"
                onClick={logout}
                className="text-slate-500 hover:text-slate-900"
              >
                Log out
              </button>
            </div>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname || '/retail')}`}
              className="shrink-0 rounded-full bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
