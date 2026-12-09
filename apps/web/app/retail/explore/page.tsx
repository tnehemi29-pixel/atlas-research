import Link from 'next/link';
import { displayCompanyName } from '@/lib/retail/displayName';
import { listResearchedCompanies, STARTER_TICKERS } from '@/lib/retail/explore';
import { HeroSearch } from '@/components/retail/HeroSearch';
import { EmptyState } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const companies = await listResearchedCompanies();
  const loaded = new Set(companies.map((c) => c.ticker));
  const starters = STARTER_TICKERS.filter((s) => !loaded.has(s.ticker));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Explore companies</h1>
        <p className="mt-1 text-slate-600">
          Any company that files with the SEC can be researched. Search for one, or pick from the
          list.
        </p>
        <div className="mt-4 max-w-2xl">
          <HeroSearch />
        </div>
      </header>

      <section aria-labelledby="loaded">
        <h2 id="loaded" className="text-lg font-semibold tracking-tight">
          Ready to open
        </h2>
        <p className="text-sm text-slate-500">Filings for these companies are already loaded.</p>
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
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-600"
                >
                  <span className="text-xs font-semibold text-emerald-700">{c.ticker}</span>
                  <span className="font-medium">{displayCompanyName(c.name)}</span>
                  <span className="mt-1 text-xs text-slate-500">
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
          <h2 id="starters" className="text-lg font-semibold tracking-tight">
            Good first companies
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {starters.map((c) => (
              <li key={c.ticker}>
                <Link
                  href={`/retail/company/${c.ticker}`}
                  className="block h-full rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-600"
                >
                  <span className="text-xs font-semibold text-emerald-700">{c.ticker}</span>
                  <p className="font-medium">{c.name}</p>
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
