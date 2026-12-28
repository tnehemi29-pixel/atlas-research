/** Asks for today's share price when no market-data source supplies one. It is
 * the one thing the valuation pages need first, so it leads the page. */
export function PriceEntry({
  title,
  children,
  value,
  onChange,
}: {
  title: string;
  children: React.ReactNode;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-2xl bg-emerald-900 p-6 text-white sm:p-8">
      <div className="max-w-xl">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 leading-relaxed text-emerald-100">{children}</p>
      </div>
      <label className="flex items-baseline gap-2 rounded-xl bg-white px-5 py-3 text-slate-900 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white">
        <span className="text-2xl text-slate-500">$</span>
        <input
          inputMode="decimal"
          aria-label="Today's share price"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0.00"
          className="w-40 bg-transparent text-4xl font-semibold tabular-nums tracking-tight outline-none placeholder:text-slate-300"
        />
      </label>
    </section>
  );
}
