import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { listOwnedValuationModels } from '@/lib/services/valuationModelService';
import { STARTER_TICKERS } from '@/lib/retail/explore';
import { HeroSearch } from '@/components/retail/HeroSearch';
import { Card, CardTitle } from '@/components/retail/ui';
import { RetailDemo } from '@/components/home/RetailDemo';
import { SamplePriceProvider } from '@/components/home/SamplePrice';

export const dynamic = 'force-dynamic';

const STEPS = [
  {
    title: 'Understand the business',
    body: 'Revenue, margins, cash flow and debt from the company’s own filings, each with a short explanation.',
  },
  {
    title: 'Estimate what it is worth',
    body: 'A discounted cash flow model with bear, base and bull cases. Change the assumptions and watch the value move.',
  },
  {
    title: 'See what the price assumes',
    body: '“What You Have to Believe” works backwards from today’s share price to the growth and margins it implies.',
  },
];

export default async function RetailHome() {
  const user = await getCurrentUser();
  const models = user ? await listOwnedValuationModels(user.id, 4) : [];

  return (
    <div className="space-y-8">
      <section className="grid items-center gap-10 rounded-3xl bg-emerald-900 px-6 py-10 text-white sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div>
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Research a company, value it, and see what its price assumes.
          </h1>
          <p className="mt-3 max-w-xl text-emerald-100">
            {user?.name ? `Welcome back, ${user.name}. ` : ''}Built on SEC filings and a transparent
            valuation model. Every number shows where it came from.
          </p>
          <div className="mt-6 max-w-2xl text-slate-900">
            <HeroSearch />
          </div>
        </div>
        <div className="hidden lg:block">
          <SamplePriceProvider>
            <RetailDemo overhang={false} />
          </SamplePriceProvider>
        </div>
      </section>

      {models.length > 0 && (
        <Card>
          <CardTitle
            aside={
              <Link
                href="/retail/models"
                className="text-sm font-medium text-emerald-700 hover:underline"
              >
                All models
              </Link>
            }
          >
            Your recent models
          </CardTitle>
          <ul className="grid gap-3 sm:grid-cols-2">
            {models.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/retail/company/${m.ticker}/valuation?model=${m.id}`}
                  className="block rounded-xl border border-slate-200 p-4 hover:border-emerald-600"
                >
                  <p className="text-xs font-semibold text-emerald-700">{m.ticker}</p>
                  <p className="font-medium text-slate-900">{m.name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Version {m.latestVersion} · updated {m.updatedAt.toLocaleDateString('en-US')}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-lg font-semibold tracking-tight">
          How Atlas Retail works
        </h2>
        <ol className="mt-3 grid gap-x-8 border-t border-slate-200 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.title} className="border-b border-slate-200 py-4 sm:border-b-0">
              <p className="font-semibold text-slate-900">{s.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="start-here">
        <div className="flex items-end justify-between">
          <h2 id="start-here" className="text-lg font-semibold tracking-tight">
            Not sure where to start?
          </h2>
          <Link
            href="/retail/explore"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            Explore companies
          </Link>
        </div>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STARTER_TICKERS.map((c) => (
            <li key={c.ticker}>
              <Link
                href={`/retail/company/${c.ticker}`}
                className="block h-full rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-600"
              >
                <p className="text-xs font-semibold text-emerald-700">{c.ticker}</p>
                <p className="font-semibold">{c.name}</p>
                <p className="mt-1 text-sm text-slate-600">{c.why}</p>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          These open from SEC filings the first time, which can take a few seconds.
        </p>
      </section>
    </div>
  );
}
