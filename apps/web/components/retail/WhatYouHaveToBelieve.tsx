'use client';

import { useMemo, useRef, useState } from 'react';
import { track } from '@/lib/retail/track';
import type { DcfAssumptions, DcfMarketData, HistoricalYear } from '@/lib/valuation/types';
import {
  runReverseDcf,
  type ImpliedAssumption,
  type SolvedDriver,
} from '@/lib/valuation/reverseDcf';
import { applyRetailInputs } from '@/lib/retail/retailAssumptions';
import { formatPrice } from '@/lib/utils/format';
import { Card, CardTitle, formatPct, InfoTip, SourceNote } from './ui';
import type { GlossaryKey } from '@/lib/retail/glossary';

export interface WhatYouHaveToBelieveProps {
  ticker: string;
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  assumptions: DcfAssumptions;
}

const DRIVER_LESSON: Record<SolvedDriver, GlossaryKey> = {
  revenueGrowth: 'revenueGrowth',
  operatingMargin: 'operatingMargin',
  wacc: 'wacc',
  terminalGrowth: 'terminalGrowth',
};

const LABEL: Record<SolvedDriver, string> = {
  revenueGrowth: 'Revenue growth per year',
  operatingMargin: 'Operating margin',
  wacc: 'Return you can expect (discount rate)',
  terminalGrowth: 'Long-run growth after the forecast',
};

function sentence(i: ImpliedAssumption, years: number): string {
  const v = formatPct(i.impliedValue);
  switch (i.driver) {
    case 'revenueGrowth':
      return `Revenue grows about ${v} a year for the next ${years} years${
        i.historicalValue !== null
          ? `, compared with ${formatPct(i.historicalValue)} a year recently`
          : ''
      }.`;
    case 'operatingMargin':
      return `The operating margin averages ${v}${
        i.historicalValue !== null
          ? `, compared with ${formatPct(i.historicalValue)} on average in the filings`
          : ''
      }.`;
    case 'wacc':
      return `Buying at today’s price earns about ${v} a year if the base-case cash flows come true. That is the return the price implies.`;
    case 'terminalGrowth':
      return `After year ${years}, cash flows grow ${v} a year forever.`;
  }
}

function outOfRangeSentence(i: ImpliedAssumption): string {
  const [lo, hi] = i.searchRange;
  // 'above' means the answer lies above the top of the range searched.
  if (i.driver === 'wacc') {
    return i.outOfRange === 'above'
      ? `Today’s price is below the model value even at a ${formatPct(hi)} return, so the implied return is higher than ${formatPct(hi)}.`
      : `Even a ${formatPct(lo)} return doesn’t get the model up to today’s price, so changing the return alone can’t explain it.`;
  }
  return i.outOfRange === 'above'
    ? `Even ${formatPct(hi)}, the most Atlas tests, isn’t enough on its own to reach today’s price.`
    : `Even ${formatPct(lo)}, the least Atlas tests, gives a value above today’s price.`;
}

export function WhatYouHaveToBelieve({
  ticker,
  historicals,
  marketData,
  assumptions,
}: WhatYouHaveToBelieveProps) {
  const quoteMissing = marketData.currentSharePrice === null;
  const [priceText, setPriceText] = useState('');
  const priceTracked = useRef(false);
  const typedPrice = Number(priceText);
  const sharePrice =
    priceText.trim() && Number.isFinite(typedPrice) && typedPrice > 0 ? typedPrice : null;

  const inputs = useMemo(
    () => applyRetailInputs(assumptions, marketData, historicals, { sharePrice }),
    [assumptions, marketData, historicals, sharePrice],
  );
  const result = useMemo(
    () =>
      runReverseDcf({
        historicals,
        marketData: inputs.marketData,
        assumptions: inputs.assumptions,
      }),
    [historicals, inputs],
  );
  const maxSwing = Math.max(...result.sensitivities.map((s) => s.swing ?? 0), 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle tip="reverseDcf">What you have to believe</CardTitle>
        <p className="max-w-3xl text-slate-700">
          Instead of asking what {ticker} is worth, this works backwards from the share price. For
          each key assumption, Atlas finds the value that makes the model land exactly on
          today&apos;s price, holding everything else at the base case.
        </p>
        {quoteMissing && (
          <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">Today&apos;s share price</span>
            <span className="text-slate-500">$</span>
            <input
              inputMode="decimal"
              value={priceText}
              onChange={(e) => {
                setPriceText(e.target.value);
                if (!priceTracked.current && Number(e.target.value) > 0) {
                  priceTracked.current = true;
                  track('believe_price_entered', ticker);
                }
              }}
              placeholder="from your broker"
              aria-label="Today's share price"
              className="w-36 rounded-lg border border-slate-300 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
            />
            <span className="text-xs text-slate-500">
              No market-data source is connected, so enter it yourself.
            </span>
          </label>
        )}
        {result.marketPrice !== null && result.baseImpliedPrice !== null && (
          <p className="mt-4 text-sm text-slate-600">
            Today&apos;s price:{' '}
            <span className="font-semibold text-slate-900">{formatPrice(result.marketPrice)}</span>
            {' · '}Base-case model value:{' '}
            <span className="font-semibold text-slate-900">
              {formatPrice(result.baseImpliedPrice)}
            </span>
          </p>
        )}
      </Card>

      {result.blockedReason ? (
        <Card>
          <p className="font-medium">
            {quoteMissing && sharePrice === null
              ? 'Enter a share price above to start.'
              : result.blockedReason}
          </p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {result.implied.map((i) => (
              <Card key={i.driver}>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  The price assumes…
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                  {LABEL[i.driver]}
                  <InfoTip term={DRIVER_LESSON[i.driver]} />
                </p>
                {i.impliedValue !== null ? (
                  <>
                    <p className="mt-2 text-3xl font-semibold tabular-nums">
                      {formatPct(i.impliedValue)}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {sentence(i, result.forecastYears)}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {outOfRangeSentence(i)}
                  </p>
                )}
                <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500">
                  <div>
                    <dt>Base case uses</dt>
                    <dd className="font-medium text-slate-800">{formatPct(i.baseValue)}</dd>
                  </div>
                  {i.historicalValue !== null && (
                    <div>
                      <dt>Filed history</dt>
                      <dd className="font-medium text-slate-800">{formatPct(i.historicalValue)}</dd>
                    </div>
                  )}
                </dl>
                {i.impliedValue !== null && i.residual !== null && result.marketPrice !== null && (
                  <p className="mt-3 text-[11px] text-slate-400">
                    Check: the model at {formatPct(i.impliedValue, { digits: 2 })} gives{' '}
                    {formatPrice(result.marketPrice + i.residual)} vs. the{' '}
                    {formatPrice(result.marketPrice)} price. Searched {formatPct(i.searchRange[0])}{' '}
                    to {formatPct(i.searchRange[1])}.
                  </p>
                )}
              </Card>
            ))}
          </div>

          <Card>
            <CardTitle tip="sensitivity">Which assumptions matter most</CardTitle>
            <ul className="space-y-3">
              {result.sensitivities.map((s) => (
                <li key={s.driver}>
                  <div className="flex justify-between text-sm">
                    <span>
                      {LABEL[s.driver]}{' '}
                      <span className="text-slate-500">(±{formatPct(s.step)})</span>
                    </span>
                    <span className="tabular-nums text-slate-600">
                      lower {formatPrice(s.priceIfLower)} · higher {formatPrice(s.priceIfHigher)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-emerald-600"
                      style={{
                        width: `${maxSwing ? (((s.swing ?? 0) / maxSwing) * 100).toFixed(1) : 0}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <SourceNote>
              Each bar moves one base-case assumption by the step shown and reruns the model. Longer
              bars mean that assumption moves the value per share more.
              {result.terminalValueShareOfEv !== null &&
                ` In the base case, ${formatPct(result.terminalValueShareOfEv, { digits: 0 })} of the business value comes from after year ${result.forecastYears}.`}
            </SourceNote>
          </Card>

          <Card>
            <CardTitle>How this is calculated</CardTitle>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>Start from the base-case model on the Valuation tab.</li>
              <li>Change one assumption and leave the others alone.</li>
              <li>
                Search a fixed range for the value where the model&apos;s price equals today&apos;s
                price: scan 60 evenly spaced points, then keep halving the bracket around the
                crossing until it is narrower than 0.00001 percentage points.
              </li>
              <li>
                If no value in the range works, say so. Atlas never extends the range or guesses.
              </li>
            </ol>
            <SourceNote>
              Each answer assumes everything else stays at the base case. In reality several things
              change at once, so treat these as separate tests of how demanding the price is, not
              forecasts.
            </SourceNote>
          </Card>
        </>
      )}
    </div>
  );
}
