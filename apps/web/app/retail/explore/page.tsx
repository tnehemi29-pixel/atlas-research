import Link from 'next/link';
import { displayCompanyName } from '@/lib/retail/displayName';
import { listResearchedCompanies, STARTER_TICKERS } from '@/lib/retail/explore';
import { HeroSearch } from '@/components/retail/HeroSearch';
import { EmptyState, RetailBand } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const companies = await listResearchedCompanies();
  const loaded = new Set(companies.map((c) => c.ticker));
  const starters = STARTER_TICKERS.filter((s) => !loaded.has(s.ticker));

  return (
    <div className="space-y-8">
      <RetailBand title="Explore companies">
        <p>Any company that files with the SEC can be researched. Search for one, or pick below.</p>
        <div className="mt-5 max-w-2xl text-slate-900">
          <HeroSearch />
        </div>
      </RetailBand>

      <section aria-labelledby="loaded">
        <h2 id="loaded" className="text-2xl font-semibold tracking-tight">
          Ready to open
        </h2>
        <p className="mt-1 text-slate-600">Filings for these companies are already loaded.</p>
        {companies.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="No companies loaded yet">
              Search for a company above. Its filings load the first time you open it.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((c) => (
              <li key={c.ticker}>
                <Link
                  href={`/retail/company/${c.ticker}`}
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-600"
                >
                  <span className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
                    {displayCompanyName(c.name)}
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {c.ticker}
                    </span>
                  </span>
                  <span className="mt-1 text-sm text-slate-600">
                    {[c.sector, c.industry].filter(Boolean).join(' · ') || 'Sector not reported'}
                    {c.latestFiscalYear ? ` · latest FY${c.latestFiscalYear}` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {starters.length > 0 && (
        <section aria-labelledby="starters">
          <h2 id="starters" className="text-2xl font-semibold tracking-tight">
            Good first companies
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {starters.map((c) => (
              <li key={c.ticker}>
                <Link
                  href={`/retail/company/${c.ticker}`}
                  className="block h-full rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-600"
                >
                  <p className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
                    {c.name}
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {c.ticker}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{c.why}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
