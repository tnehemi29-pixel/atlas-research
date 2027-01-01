'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';

/** Search and a switch to Atlas Retail, for visitors reading Enterprise
 * company pages without an account (they have no dashboard to start from). */
export function GuestCompanyBar() {
  const pathname = usePathname() ?? '';
  const ticker = pathname.match(/^\/company\/([^/]+)/)?.[1];
  if (!ticker) return null;
  return (
    <div className="order-3 flex w-full items-center gap-4 sm:order-none sm:w-auto sm:max-w-lg sm:flex-1">
      <div className="min-w-0 flex-1 [&_input]:py-2 [&_input]:text-sm">
        <CompanySearch placeholder="Search a company or ticker…" formatName={displayCompanyName} />
      </div>
      <Link
        href={`/retail/company/${ticker}`}
        className="shrink-0 text-sm font-medium text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        Atlas Retail
      </Link>
    </div>
  );
}
