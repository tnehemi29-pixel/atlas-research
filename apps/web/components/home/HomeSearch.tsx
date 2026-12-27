'use client';

import { useState } from 'react';
import { CompanySearch } from '@/components/company-search/CompanySearch';
import { displayCompanyName } from '@/lib/retail/displayName';

const retailHref = (ticker: string) => `/retail/company/${encodeURIComponent(ticker)}`;

const EXAMPLES = ['COST', 'AAPL', 'NVDA', 'JPM', 'KO'];

/** The homepage search. Anyone can search; opening a result needs an
 * account (middleware sends signed-out visitors to /login and back). */
export function HomeSearch() {
  const [prefill, setPrefill] = useState<{ text: string; key: number }>();
  return (
    <div>
      <div className="[&_input::placeholder]:text-ink/60 [&_input]:border-ink/35 [&_input]:py-4 [&_input]:text-lg [&_input]:shadow-[0_10px_30px_-18px_rgba(20,24,28,0.45)]">
        <CompanySearch
          inputId="home-search"
          placeholder="Company or ticker, e.g. COST"
          hrefFor={retailHref}
          formatName={displayCompanyName}
          prefill={prefill}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm sm:gap-2">
        <span className="text-ink/60">Try</span>
        {EXAMPLES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setPrefill({ text: t, key: Date.now() })}
            className="border-ink/15 bg-paper text-ink hover:border-accent hover:text-accent focus-visible:outline-accent rounded-full border px-2.5 py-1 font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-3"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
