'use client';

import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';
import { retailCompanyHref } from './RetailNav';

export function HeroSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  return (
    <div className="[&_input]:rounded-2xl [&_input]:border-slate-300 [&_input]:py-4 [&_input]:text-base">
      <CompanySearch
        placeholder="Search by company name or ticker, e.g. Costco or COST"
        autoFocus={autoFocus}
        hrefFor={retailCompanyHref}
        formatName={displayCompanyName}
      />
    </div>
  );
}
