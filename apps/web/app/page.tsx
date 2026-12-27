import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { HomeSearch } from '@/components/home/HomeSearch';

export const dynamic = 'force-dynamic';

/* The two halves line up with the 72rem content column above them while
   their colour fields run to the screen edges. */
const LEFT_INSET = 'md:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]';
const RIGHT_INSET = 'md:pr-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]';

/* Sample company used to show both readings. Fictional on purpose, and
   labelled as sample data wherever it appears. */
const SAMPLE = {
  name: 'Harbor Goods Co.',
  ticker: 'HRBR',
  price: '$112.40',
  pastGrowth: 6.1,
  impliedGrowth: 8.4,
};

const RETAIL_FEATURES = [
  'Revenue, margins, cash flow and debt from 10-K and 10-Q filings, each with a short note',
  'A discounted cash flow model with bear, base and bull cases you can change',
  'What You Have to Believe: the growth and margins the share price implies',
  'An assistant that answers from the company’s own filings',
];

const ENTERPRISE_FEATURES = [
  'Filing and earnings-call analysis that cites the passage it came from',
  'Valuation models with saved versions, comparable companies and backtests',
  'Watchlists, portfolio tracking, alerts and a feed of new filings',
  'Shared workspaces with notes, tasks, reviews and integrity checks on claims',
];

function Actions({
  signedIn,
  href,
  openLabel,
  primary,
  secondary,
}: {
  signedIn: boolean;
  href: string;
  openLabel: string;
  primary: string;
  secondary: string;
}) {
  const next = encodeURIComponent(href);
  if (signedIn) {
    return (
      <Link href={href} className={primary}>
        {openLabel}
      </Link>
    );
  }
  return (
    <>
      <Link href={`/register?next=${next}`} className={primary}>
        Create a free account
      </Link>
      <Link href={`/login?next=${next}`} className={secondary}>
        Log in
      </Link>
    </>
  );
}

export default async function HomePage() {
  const user = await getCurrentUser();
  const signedIn = Boolean(user);
  const impliedShare = (SAMPLE.impliedGrowth / 10) * 100;
  const pastShare = (SAMPLE.pastGrowth / 10) * 100;

  return (
    <main className="selection:bg-accent-soft selection:text-ink">
      <header className="mx-auto max-w-6xl px-6 pb-12 pt-14 sm:pt-20">
        <h1 className="text-ink max-w-3xl text-balance font-serif text-4xl font-semibold leading-[1.1] tracking-[-0.01em] sm:text-[3.25rem]">
          Company research, straight from the filings.
        </h1>
        <p className="text-ink/70 mt-4 max-w-2xl text-lg leading-relaxed">
          Search any U.S. listed company. Read it the way you need: in plain English with Atlas
          Retail, or line by line with Atlas Enterprise. Both use the same SEC filings.
        </p>

        <div className="mt-8">
          <label htmlFor="home-search" className="text-ink mb-2 block text-sm font-semibold">
            Look up a company
          </label>
          <HomeSearch />
          {!signedIn && (
            <p className="text-ink/60 mt-2 text-sm">
              Search is open to everyone. Opening a company needs a free account.
            </p>
          )}
          <nav aria-label="Products" className="mt-6 flex gap-6 text-sm font-semibold md:hidden">
            <a href="#retail-heading" className="text-emerald-800 underline underline-offset-4">
              Atlas Retail
            </a>
            <a href="#enterprise-heading" className="text-accent underline underline-offset-4">
              Atlas Enterprise
            </a>
          </nav>
        </div>
      </header>

      <div className="grid md:grid-cols-2">
        {/* Atlas Retail: the plain-English reading */}
        <section
          aria-labelledby="retail-heading"
          className={`flex flex-col bg-emerald-900 px-6 py-12 font-sans text-white sm:py-16 md:pr-12 ${LEFT_INSET}`}
        >
          <h2 id="retail-heading" className="text-3xl font-semibold tracking-tight">
            Atlas Retail
          </h2>
          <p className="mt-2 max-w-md leading-relaxed text-emerald-100">
            For individual investors. Learn what a business earns, what it may be worth, and what
            its price assumes, with every term explained.
          </p>

          <figure className="mt-8 rounded-2xl bg-emerald-950/60 p-6 ring-1 ring-emerald-700/60">
            <figcaption className="flex items-baseline justify-between gap-4 text-sm text-emerald-200">
              <span>
                <span className="font-semibold text-white">{SAMPLE.name}</span> · {SAMPLE.ticker}
              </span>
              <span>Sample data</span>
            </figcaption>
            <p className="mt-4 text-xl leading-snug">
              At {SAMPLE.price} a share, the price assumes revenue grows about{' '}
              <strong className="font-semibold text-emerald-200">
                {SAMPLE.impliedGrowth}% a year
              </strong>{' '}
              for ten years. It has grown {SAMPLE.pastGrowth}% a year over the last five.
            </p>
            <dl className="mt-6 space-y-3 text-sm">
              <div>
                <div className="flex justify-between text-emerald-100">
                  <dt>Last five years</dt>
                  <dd className="tabular-nums">{SAMPLE.pastGrowth}%</dd>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-emerald-800" aria-hidden>
                  <div
                    className="h-2 rounded-full bg-emerald-300/70"
                    style={{ width: `${pastShare}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-white">
                  <dt>What the price assumes</dt>
                  <dd className="font-semibold tabular-nums">{SAMPLE.impliedGrowth}%</dd>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-emerald-800" aria-hidden>
                  <div
                    className="home-grow h-2 rounded-full bg-white"
                    style={{ width: `${impliedShare}%` }}
                  />
                </div>
              </div>
            </dl>
            <p className="mt-5 text-sm leading-relaxed text-emerald-100">
              So the market expects faster growth than the company has delivered. Atlas shows you
              what would have to go right.
            </p>
          </figure>

          <ul className="mt-8 flex-1 text-[15px] leading-snug text-emerald-50">
            {RETAIL_FEATURES.map((f) => (
              <li key={f} className="border-t border-emerald-700/70 py-3 last:border-b">
                {f}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Actions
              signedIn={signedIn}
              href="/retail"
              openLabel="Open Atlas Retail"
              primary="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              secondary="text-sm font-medium text-emerald-100 underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            />
          </div>
        </section>

        {/* Atlas Enterprise: the analyst's reading */}
        <section
          aria-labelledby="enterprise-heading"
          className={`bg-paper border-ink/10 flex flex-col border-t px-6 py-12 sm:py-16 md:border-l md:border-t-0 md:pl-12 ${RIGHT_INSET}`}
        >
          <h2 id="enterprise-heading" className="text-ink font-serif text-3xl font-semibold">
            Atlas Enterprise
          </h2>
          <p className="text-ink/70 mt-2 max-w-md leading-relaxed">
            For analysts and research teams. The full desk, from reading a filing to getting a
            finished case reviewed.
          </p>

          <figure className="border-ink/15 mt-8 rounded-lg border">
            <figcaption className="border-ink/10 text-ink/60 flex items-baseline justify-between gap-4 border-b px-5 py-3 text-sm">
              <span>
                <span className="text-ink font-semibold">{SAMPLE.ticker}</span> · FY2025 10-K
              </span>
              <span>Sample data</span>
            </figcaption>
            <table className="w-full text-sm">
              <caption className="sr-only">
                Sample figures for {SAMPLE.name} with the filing section each comes from
              </caption>
              <tbody className="divide-ink/10 divide-y">
                {[
                  ['Revenue', '$48.2B', 'Item 8 · p. 41'],
                  ['Revenue growth, 5-yr CAGR', `${SAMPLE.pastGrowth}%`, 'Item 8 · p. 41'],
                  ['Operating margin', '7.9%', 'Item 7 · p. 28'],
                  ['Implied growth, reverse DCF', `${SAMPLE.impliedGrowth}%`, 'WACC 8.5% · g 2.5%'],
                ].map(([label, value, source]) => (
                  <tr key={label}>
                    <th scope="row" className="text-ink/80 px-5 py-3 text-left font-normal">
                      {label}
                      <span className="bg-accent-soft text-accent mt-1 block w-fit rounded px-2 py-0.5 text-xs font-medium sm:hidden">
                        {source}
                      </span>
                    </th>
                    <td className="text-ink py-3 pl-2 pr-5 text-right align-top font-semibold tabular-nums sm:px-2 sm:align-middle">
                      {value}
                    </td>
                    <td className="hidden px-5 py-3 text-right sm:table-cell">
                      <span className="bg-accent-soft text-accent whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium">
                        {source}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <blockquote className="border-ink/10 border-t px-5 py-4">
              <p className="text-ink/80 font-serif text-[15px] italic leading-relaxed">
                “Net sales increased 6.4% to $48.2 billion in fiscal 2025, driven by comparable
                sales growth of 5.1% and 23 net new warehouses.”
              </p>
              <footer className="text-ink/60 mt-2 flex items-center gap-2 text-xs">
                <span className="bg-accent-soft text-accent shrink-0 whitespace-nowrap rounded px-2 py-0.5 font-medium">
                  Item 7 · p. 27
                </span>
                Management’s explanation of the revenue change, quoted with its source.
              </footer>
            </blockquote>
          </figure>

          <ul className="text-ink/80 mt-8 flex-1 text-[15px] leading-snug">
            {ENTERPRISE_FEATURES.map((f) => (
              <li key={f} className="border-ink/10 border-t py-3 last:border-b">
                {f}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Actions
              signedIn={signedIn}
              href="/dashboard"
              openLabel="Open Atlas Enterprise"
              primary="bg-accent hover:bg-ink focus-visible:outline-accent rounded-lg px-5 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              secondary="text-ink/70 hover:text-ink focus-visible:outline-accent text-sm font-medium underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            />
          </div>
        </section>
      </div>

      <p className="text-ink/60 mx-auto max-w-6xl px-6 py-6 text-xs">
        Atlas is a research and education tool, not investment advice. Sample figures above are for
        a fictional company.
      </p>
    </main>
  );
}
