'use client';

import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';

const retailHref = (ticker: string) => `/retail/company/${encodeURIComponent(ticker)}`;

/** The homepage search. Anyone can search; opening a result needs an
 * account (middleware sends signed-out visitors to /login and back). */
export function HomeSearch() {
  return (
    <div className="[&_input::placeholder]:text-ink/60 [&_input]:border-ink/35 [&_input]:py-4 [&_input]:text-lg">
      <CompanySearch
        inputId="home-search"
        placeholder="Company or ticker, e.g. COST"
        hrefFor={retailHref}
        formatName={displayCompanyName}
      />
    </div>
  );
}
