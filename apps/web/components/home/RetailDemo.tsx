'use client';

import { useId } from 'react';
import { useSamplePrice } from './SamplePrice';
import { SAMPLE_MODEL } from './impliedGrowth';

const MIN = 60;
const MAX = 180;
const BAR_MAX = 0.15;

const pct = (g: number) => `${(g * 100).toFixed(1)}%`;
const width = (g: number) => `${Math.max(0, Math.min(1, g / BAR_MAX)) * 100}%`;

/** A small, working piece of Atlas Retail's "What You Have to Believe" page,
 * for a fictional company. Drag the price and the implied growth follows. */
export function RetailDemo({ overhang = true }: { overhang?: boolean } = {}) {
  const { price, setPrice, growth: g } = useSamplePrice();
  const sliderId = useId();
  const past = SAMPLE_MODEL.pastGrowth;
  const gap = g - past;
  const verdict =
    Math.abs(gap) < 0.003
      ? 'About the growth it has already delivered.'
      : gap > 0
        ? 'Faster growth than it has delivered. Atlas shows what would have to go right.'
        : 'Slower growth than it has delivered. The price asks less than the company has already done.';

  return (
    <figure
      className={`relative z-10 overflow-hidden rounded-2xl bg-white text-slate-900 ${
        overhang
          ? 'shadow-[0_30px_70px_-24px_rgba(2,24,18,0.75)] md:-mr-14 lg:-mr-20'
          : 'border border-slate-200 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.45)]'
      }`}
    >
      <figcaption className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
        <span>
          <span className="font-semibold text-slate-900">Harbor Goods Co.</span> · HRBR
        </span>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
          Sample data
        </span>
      </figcaption>

      <div className="px-5 pb-6 pt-5 sm:px-7">
        <p className="text-sm font-medium text-slate-600">What the price assumes</p>
        <p className="mt-1 flex items-baseline gap-3">
          <output
            htmlFor={sliderId}
            className="text-6xl font-semibold tabular-nums tracking-tight text-emerald-700 sm:text-7xl"
          >
            {pct(g)}
          </output>
          <span className="text-sm leading-tight text-slate-600">
            revenue growth
            <br />a year for 10 years
          </span>
        </p>

        <dl className="mt-6 space-y-3 text-sm">
          <div>
            <div className="flex justify-between text-slate-600">
              <dt>What it grew, last five years</dt>
              <dd className="tabular-nums">{pct(past)}</dd>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-slate-100" aria-hidden>
              <div className="h-2 rounded-full bg-slate-400" style={{ width: width(past) }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-medium text-slate-900">
              <dt>What the price assumes</dt>
              <dd className="tabular-nums">{pct(g)}</dd>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-slate-100" aria-hidden>
              <div
                className="h-2 rounded-full bg-emerald-600 transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{ width: width(g) }}
              />
            </div>
          </div>
        </dl>

        <p className="mt-4 min-h-[2.5rem] text-sm leading-snug text-slate-700">{verdict}</p>

        <div className="mt-5 rounded-xl bg-emerald-50 px-4 py-3">
          <div className="flex items-baseline justify-between text-sm">
            <label htmlFor={sliderId} className="font-medium text-emerald-900">
              Try a different share price
            </label>
            <span className="font-semibold tabular-nums text-emerald-900">${price.toFixed(2)}</span>
          </div>
          <input
            id={sliderId}
            type="range"
            min={MIN}
            max={MAX}
            step={1}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            aria-valuetext={`$${price.toFixed(2)}, implies ${pct(g)} yearly growth`}
            className="mt-2 w-full accent-emerald-700"
          />
          <div className="flex justify-between text-xs tabular-nums text-emerald-900/70">
            <span>${MIN}</span>
            <span>${MAX}</span>
          </div>
        </div>
      </div>
    </figure>
  );
}
