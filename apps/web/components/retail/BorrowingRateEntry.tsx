'use client';

import { useState } from 'react';
import { parseCostOfDebtPercentInput } from '@/lib/valuation/costOfDebtAssumption';

/** Some companies stop reporting interest expense, so the model has no
 * borrowing rate and cannot run. Asks for one instead of guessing it. */
export function BorrowingRateEntry({
  ticker,
  onChange,
}: {
  ticker: string;
  onChange: (rate: number | null) => void;
}) {
  const [text, setText] = useState('');
  const parsed = text.trim() ? parseCostOfDebtPercentInput(text) : null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-12 gap-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="max-w-xl">
        <h2 className="text-xl font-semibold tracking-tight">
          What interest rate does {ticker} pay on its debt?
        </h2>
        <p className="mt-2 leading-relaxed text-slate-600">
          Its latest annual report doesn&apos;t list interest expense, so Atlas can&apos;t work this
          out. The debt note in the 10-K gives the rates on its bonds. Atlas won&apos;t pick a
          number for you.
        </p>
      </div>
      <div>
        <label className="inline-flex items-baseline gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-600/30">
          <input
            inputMode="decimal"
            aria-label="Interest rate on debt, percent"
            aria-invalid={parsed?.ok === false}
            aria-describedby="borrowing-rate-error"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const next = parseCostOfDebtPercentInput(e.target.value);
              onChange(next.ok ? next.ratio : null);
            }}
            placeholder="0.0"
            className="w-24 bg-transparent text-right text-3xl font-semibold tabular-nums tracking-tight outline-none placeholder:text-slate-300"
          />
          <span className="text-2xl text-slate-500">%</span>
        </label>
        <p id="borrowing-rate-error" role="status" className="mt-2 text-sm text-rose-700">
          {parsed?.ok === false ? parsed.error : ''}
        </p>
      </div>
    </section>
  );
}
