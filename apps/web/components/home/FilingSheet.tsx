/** Header illustration: one passage from a (fictional) 10-K and how each
 * product reads it. Every word is real copy, so it stays a readable figure. */
export function FilingSheet({ onDark = false }: { onDark?: boolean } = {}) {
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <figcaption className="sr-only">
        A sample filing passage and how Atlas Retail and Atlas Enterprise each present it
      </figcaption>
      {/* the sheet behind, so it reads as a document */}
      <div
        aria-hidden
        className="border-ink/10 bg-paper absolute inset-x-6 -top-3 h-24 rounded-lg border"
      />
      <div className="border-ink/10 bg-paper relative rounded-lg border px-6 pb-16 pt-5 font-serif shadow-[0_30px_60px_-30px_rgba(20,24,28,0.5)]">
        <div className="text-ink/60 flex items-baseline justify-between gap-3 text-xs">
          <span>Harbor Goods Co. · 2025 Form 10-K · 28</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[10px] font-medium text-amber-900">
            Sample data
          </span>
        </div>
        <p className="text-ink mt-4 text-sm font-semibold">Operating Income</p>
        <div className="text-ink/60 mt-2 space-y-2 text-[13px] leading-relaxed">
          <p>
            Gross margin was 13.1% of net sales, up 20 basis points, reflecting lower freight costs
            and a higher share of membership fee income.
          </p>
          <p className="text-ink/90 text-[15px]">
            <mark className="home-mark text-ink rounded-sm bg-transparent px-0.5">
              Operating income was $3.8 billion, or 7.9% of net sales,
            </mark>{' '}
            compared with 7.4% in fiscal 2024.
          </p>
          <p>
            Selling, general and administrative expenses were 5.2% of net sales, flat with the prior
            year, as wage increases were offset by productivity gains.
          </p>
        </div>
      </div>

      <div className="relative -mt-10 grid grid-cols-2 items-start gap-3 px-2">
        <div
          className={`rounded-xl p-4 font-sans text-white shadow-[0_20px_40px_-20px_rgba(2,24,18,0.8)] ${
            onDark ? 'bg-emerald-950 ring-1 ring-emerald-500/60' : 'bg-emerald-900'
          }`}
        >
          <p className="text-sm font-semibold">Atlas Retail</p>
          <p className="mt-1.5 text-sm leading-snug text-emerald-50">
            Out of every $100 in sales, about $7.90 was left as profit from running the business. A
            little more than the year before.
          </p>
        </div>
        <div className="border-ink/10 bg-paper rounded-xl border p-4 shadow-[0_20px_40px_-20px_rgba(20,24,28,0.5)]">
          <p className="text-ink font-serif text-sm font-semibold">Atlas Enterprise</p>
          <dl className="mt-1.5 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink/70">Operating margin</dt>
              <dd className="text-ink font-semibold tabular-nums">7.9%</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink/70">FY2024</dt>
              <dd className="text-ink font-semibold tabular-nums">7.4%</dd>
            </div>
          </dl>
          <span className="bg-accent-soft text-accent mt-2 inline-block rounded px-2 py-0.5 text-xs font-medium">
            Item 7 · p. 28
          </span>
        </div>
      </div>
    </figure>
  );
}
