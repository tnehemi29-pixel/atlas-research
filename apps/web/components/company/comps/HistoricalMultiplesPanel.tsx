/**
 * Historical multiples (current vs. historical median/range) require a
 * time series of historical share price / market cap, which Atlas Research
 * doesn't retrieve yet — companyService only stores a single latest-quote
 * snapshot (see prisma/schema.prisma's Company model comment), not a price
 * history table. Rather than fabricate a trend from one data point, this
 * section is intentionally left as an honest "not yet available" panel.
 *
 * The architecture is ready for it: once a historical-price time series
 * exists (a new `PriceHistory` model + a provider call), computing
 * historical EV/Revenue, EV/EBITDA, and P/E is just `computeCompanyMultiples`
 * (lib/comps/multiples.ts) applied to each historical (price, financial
 * period) pair instead of only the latest one — the multiple formulas
 * themselves need no changes at all.
 */
export function HistoricalMultiplesPanel() {
  return (
    <section className="mt-8">
      <h2 className="text-ink font-serif text-xl font-semibold">Historical multiples</h2>
      <div className="border-ink/10 bg-paper text-ink/60 mt-3 rounded-xl border p-6 text-sm">
        <p>
          Not available yet. Comparing today&apos;s multiples with past ones needs a history of
          share prices, and Atlas only stores the latest quote.
        </p>
      </div>
    </section>
  );
}
