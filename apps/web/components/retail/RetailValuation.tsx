'use client';

import { useMemo, useRef, useState } from 'react';
import { track } from '@/lib/retail/track';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type {
  DcfAssumptions,
  DcfMarketData,
  DcfResult,
  HistoricalYear,
} from '@/lib/valuation/types';
import { runDcf } from '@/lib/valuation/engine';
import { buildSensitivityGrid } from '@/lib/valuation/sensitivity';
import { DEFAULT_BEAR_DELTAS, DEFAULT_BULL_DELTAS } from '@/lib/valuation/scenarios';
import { runRetailScenarios, scenarioRange } from '@/lib/retail/scenarios';
import {
  applyRetailInputs,
  currentDriverValues,
  type RetailInputs,
} from '@/lib/retail/retailAssumptions';
import { createSavedModel, saveModelVersion } from '@/lib/api/valuationModels';
import { ApiError } from '@/lib/api/companies';
import { formatCompactCurrency, formatPrice, formatShares } from '@/lib/utils/format';
import { Card, CardTitle, formatPct, InfoTip, SourceNote, Termed, UpsidePill } from './ui';
import type { GlossaryKey } from '@/lib/retail/glossary';
import { ValuationRangeBar } from './ValuationRangeBar';
import { BorrowingRateEntry } from './BorrowingRateEntry';
import { needsCostOfDebtAssumption } from '@/lib/valuation/costOfDebtAssumption';
import { usePublishEnteredPrice } from '@/lib/retail/enteredPrice';
import { PriceEntry } from './PriceEntry';
import { ModelIssues } from './ModelIssues';

export interface RetailValuationProps {
  ticker: string;
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  /** The starting assumptions: the user's saved model, or the defaults. */
  startingAssumptions: DcfAssumptions;
  loadedModel: { id: string; name: string; version: number; canWrite: boolean } | null;
  signedIn: boolean;
  canSave: boolean;
}

type Driver = 'revenueGrowth' | 'operatingMargin' | 'discountRate' | 'terminalGrowth';

const DRIVERS: Array<{
  key: Driver;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  tip?: GlossaryKey;
  /** Where the starting value really comes from. */
  origin: string;
}> = [
  {
    key: 'revenueGrowth',
    origin: 'Starts at the average in its filings.',
    label: 'Revenue growth per year',
    hint: 'How fast sales grow each year of the forecast.',
    tip: 'revenueGrowth',
    min: -0.1,
    max: 0.3,
    step: 0.005,
  },
  {
    key: 'operatingMargin',
    origin: 'Starts at the average in its filings.',
    label: 'Operating margin',
    hint: 'Profit from operations as a share of sales.',
    min: -0.1,
    max: 0.6,
    step: 0.005,
    tip: 'operatingMargin',
  },
  {
    key: 'discountRate',
    origin: 'Starts from Atlas defaults, not a filing. See how it is built below.',
    label: 'Discount rate (WACC)',
    hint: 'The return investors demand. Higher means future cash is worth less today.',
    min: 0.04,
    max: 0.16,
    step: 0.0025,
    tip: 'wacc',
  },
  {
    key: 'terminalGrowth',
    origin: 'Starts at an Atlas default, not a filing.',
    label: 'Long-run growth',
    hint: 'Growth forever after the forecast. Usually near inflation.',
    min: 0,
    max: 0.04,
    step: 0.0025,
    tip: 'terminalGrowth',
  },
];

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

export function RetailValuation(props: RetailValuationProps) {
  const { ticker, historicals, marketData, startingAssumptions, loadedModel } = props;
  const router = useRouter();
  const quoteMissing = marketData.currentSharePrice === null;

  const initialPrice = useMemo(() => {
    const override = startingAssumptions.wacc.marketCapOverride;
    const shares = marketData.dilutedSharesOutstanding;
    if (!quoteMissing || !override || !shares) return null;
    return Math.round((override / shares) * 100) / 100;
  }, [quoteMissing, startingAssumptions, marketData]);

  const [inputs, setInputs] = useState<RetailInputs>({ sharePrice: initialPrice });
  const [priceText, setPriceText] = useState(initialPrice !== null ? String(initialPrice) : '');

  const applied = useMemo(
    () => applyRetailInputs(startingAssumptions, marketData, historicals, inputs),
    [startingAssumptions, marketData, historicals, inputs],
  );
  const scenarios = useMemo(
    () =>
      runRetailScenarios({
        historicals,
        marketData: applied.marketData,
        assumptions: applied.assumptions,
      }),
    [historicals, applied],
  );
  const base = scenarios.base;
  const range = scenarioRange(scenarios);
  const shown = currentDriverValues(base, applied.assumptions);
  const defaultsRun = useMemo(() => {
    const d = applyRetailInputs(startingAssumptions, marketData, historicals, {
      sharePrice: inputs.sharePrice,
      costOfDebt: inputs.costOfDebt,
    });
    return currentDriverValues(
      runDcf({ historicals, marketData: d.marketData, assumptions: d.assumptions }),
      d.assumptions,
    );
  }, [startingAssumptions, marketData, historicals, inputs.sharePrice, inputs.costOfDebt]);

  const touched = (
    ['revenueGrowth', 'operatingMargin', 'discountRate', 'terminalGrowth'] as Driver[]
  ).some((k) => inputs[k] != null);

  const tracked = useRef({ slider: false, price: false });
  function setDriver(key: Driver, value: number | null) {
    if (value !== null && !tracked.current.slider) {
      tracked.current.slider = true;
      track('valuation_slider', ticker);
    }
    setInputs((prev) => ({ ...prev, [key]: value }));
  }

  function commitPrice(text: string) {
    setPriceText(text);
    const n = Number(text);
    const valid = Boolean(text.trim()) && Number.isFinite(n) && n > 0;
    if (valid && !tracked.current.price) {
      tracked.current.price = true;
      track('valuation_price_entered', ticker);
    }
    setInputs((prev) => ({ ...prev, sharePrice: valid ? n : null }));
  }

  const price = applied.marketData.currentSharePrice;
  usePublishEnteredPrice(quoteMissing ? price : null);
  const waitingForPrice = quoteMissing && price === null;
  const waitingForRate = !waitingForPrice && needsCostOfDebtAssumption(base.issues);
  // Stays on screen once shown, so the rate can be changed after it is typed.
  const [askedRate, setAskedRate] = useState(false);
  if (waitingForRate && !askedRate) setAskedRate(true);

  return (
    <div className="space-y-6">
      {quoteMissing && (
        <PriceEntry title="What is the share price today?" value={priceText} onChange={commitPrice}>
          No market-data source is connected yet, so copy it from your broker or a quote site. Atlas
          multiplies it by the {formatShares(marketData.dilutedSharesOutstanding)} diluted shares in
          the latest filing to get the company&apos;s market value.
        </PriceEntry>
      )}
      {askedRate && (
        <BorrowingRateEntry
          ticker={ticker}
          onChange={(rate) => setInputs((prev) => ({ ...prev, costOfDebt: rate }))}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardTitle
            aside={
              touched ? (
                <button
                  type="button"
                  onClick={() =>
                    setInputs((p) => ({
                      sharePrice: p.sharePrice,
                      costOfDebt: p.costOfDebt,
                    }))
                  }
                  className="text-sm font-medium text-emerald-700 hover:underline"
                >
                  Reset
                </button>
              ) : null
            }
          >
            Your assumptions
          </CardTitle>
          <div className="space-y-5">
            {DRIVERS.map((d) => {
              const value = shown[d.key];
              const def = defaultsRun[d.key];
              const isSet = inputs[d.key] != null;
              const sliderValue = clamp(value ?? def ?? d.min, d.min, d.max);
              return (
                <div key={d.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={`drv-${d.key}`}
                      className="flex items-center gap-1.5 text-sm font-medium"
                    >
                      {d.label}
                      {d.tip && <InfoTip term={d.tip} />}
                    </label>
                    <span className="text-sm font-semibold tabular-nums">{formatPct(value)}</span>
                  </div>
                  <input
                    id={`drv-${d.key}`}
                    type="range"
                    min={d.min}
                    max={d.max}
                    step={d.step}
                    value={sliderValue}
                    disabled={value === null && def === null}
                    onChange={(e) => setDriver(d.key, Number(e.target.value))}
                    className="mt-2 w-full accent-emerald-700"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {d.hint}{' '}
                    {isSet ? (
                      <button
                        type="button"
                        onClick={() => setDriver(d.key, null)}
                        className="font-medium text-emerald-700 hover:underline"
                      >
                        Back to default ({formatPct(def)})
                      </button>
                    ) : (
                      <span>{loadedModel ? 'From your saved model.' : d.origin}</span>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
          {applied.discountRateError && (
            <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
              {applied.discountRateError}
            </p>
          )}
          <SaveModel
            {...props}
            assumptions={applied.assumptions}
            onSaved={(id) => router.replace(`/retail/company/${ticker}/valuation?model=${id}`)}
          />
          {loadedModel && (
            <p className="mt-2 text-xs text-slate-500">
              Started from your saved model &ldquo;{loadedModel.name}&rdquo; (version{' '}
              {loadedModel.version}).{' '}
              <Link
                href={`/retail/company/${ticker}/valuation`}
                className="text-emerald-700 hover:underline"
              >
                Start fresh
              </Link>
            </p>
          )}
        </Card>

        <div className="min-w-0 space-y-6 lg:col-span-3">
          <Card>
            <CardTitle tip="intrinsicValue">Estimated value per share</CardTitle>
            {range ? (
              <>
                <div className="flex flex-wrap items-baseline gap-3">
                  <p className="text-6xl font-semibold tabular-nums tracking-tight text-emerald-800">
                    {formatPrice(range.base)}
                  </p>
                  <UpsidePill value={base.upsideDownside} />
                </div>
                <ValuationRangeBar range={range} price={price} />
              </>
            ) : waitingForPrice || waitingForRate ? (
              <p className="max-w-xl leading-relaxed text-slate-600">
                Enter {waitingForPrice ? 'a share price' : 'the interest rate'} above and the
                estimate appears here, with bear, base and bull cases side by side.
              </p>
            ) : (
              <ModelIssues
                title="The model can’t produce a value with these inputs."
                issues={base.issues.filter((i) => i.severity === 'ERROR')}
              />
            )}
          </Card>
          {range && <ScenarioTable scenarios={scenarios} />}
        </div>
      </div>

      {base.isValid && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <WaccExplainer
            result={base}
            assumptions={applied.assumptions}
            betaRetrieved={marketData.beta !== null}
          />
          <ValueBreakdown result={base} />
        </div>
      )}
      {base.isValid && (
        <SensitivityCard
          historicals={historicals}
          marketData={applied.marketData}
          assumptions={applied.assumptions}
          baseWacc={base.wacc.wacc.value}
          price={price}
        />
      )}
    </div>
  );
}

function ScenarioTable({ scenarios }: { scenarios: ReturnType<typeof runRetailScenarios> }) {
  const rows = [
    { label: 'Bear', r: scenarios.bear, deltas: DEFAULT_BEAR_DELTAS },
    { label: 'Base', r: scenarios.base, deltas: null },
    { label: 'Bull', r: scenarios.bull, deltas: DEFAULT_BULL_DELTAS },
  ];
  const avg = (r: DcfResult, f: (y: DcfResult['forecast'][number]) => number) =>
    r.forecast.length ? r.forecast.reduce((s, y) => s + f(y), 0) / r.forecast.length : null;
  return (
    <Card>
      <CardTitle tip="scenarios">Three cases</CardTitle>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-2 pr-3 font-medium">Case</th>
              <th className="py-2 pl-3 text-right font-medium">Growth</th>
              <th className="py-2 pl-3 text-right font-medium">Margin</th>
              <th className="py-2 pl-3 text-right font-medium">Discount</th>
              <th className="py-2 pl-3 text-right font-medium">Per share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, r }) => (
              <tr
                key={label}
                className={`border-b border-slate-100 last:border-0 ${label === 'Base' ? 'font-semibold' : ''}`}
              >
                <td className="py-2 pr-3">{label}</td>
                <td className="py-2 pl-3 text-right">
                  {formatPct(avg(r, (y) => y.revenueGrowth))}
                </td>
                <td className="py-2 pl-3 text-right">{formatPct(avg(r, (y) => y.ebitMargin))}</td>
                <td className="py-2 pl-3 text-right">{formatPct(r.wacc.wacc.value)}</td>
                <td className="py-2 pl-3 text-right">{formatPrice(r.impliedSharePrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SourceNote>
        Bear lowers growth by 3 points and margin by 2 points and adds 1.5 points to the equity risk
        premium. Bull raises growth by 3 points and margin by 2 points and takes 1 point off the
        premium. Growth and margin are averages over the forecast.
      </SourceNote>
    </Card>
  );
}

function WaccExplainer({
  result,
  assumptions,
  betaRetrieved,
}: {
  result: DcfResult;
  assumptions: DcfAssumptions;
  betaRetrieved: boolean;
}) {
  const w = result.wacc;
  const betaNote = betaRetrieved
    ? assumptions.wacc.betaSource === 'estimate'
      ? ' (market estimate)'
      : ''
    : ' (default: no market data)';
  const rows: Array<[string, string, GlossaryKey]> = [
    ['Risk-free rate', formatPct(w.riskFreeRate.value, { digits: 2 }), 'riskFreeRate'],
    [`Beta${betaNote}`, w.beta.value.toFixed(2), 'beta'],
    [
      'Equity risk premium',
      formatPct(w.equityRiskPremium.value, { digits: 2 }),
      'equityRiskPremium',
    ],
    [
      'Cost of equity = risk-free + beta × premium',
      formatPct(w.costOfEquity.value, { digits: 2 }),
      'costOfEquity',
    ],
    ['Cost of debt after tax', formatPct(w.afterTaxCostOfDebt.value, { digits: 2 }), 'costOfDebt'],
    [
      'Weight of equity / debt',
      `${formatPct(w.equityWeight.value, { digits: 0 })} / ${formatPct(w.debtWeight.value, { digits: 0 })}`,
      'wacc',
    ],
  ];
  return (
    <Card>
      <CardTitle tip="wacc">How the discount rate is built</CardTitle>
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map(([k, v, term]) => (
          <div key={k} className="flex justify-between gap-4 py-2">
            <dt className="text-slate-600">
              <Termed term={term}>{k}</Termed>
            </dt>
            <dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 py-2 font-semibold">
          <dt>WACC</dt>
          <dd className="tabular-nums">{formatPct(w.wacc.value, { digits: 2 })}</dd>
        </div>
      </dl>
      <SourceNote>
        When you move the discount-rate slider, Atlas changes the equity risk premium to reach your
        rate and keeps every other input as shown.
      </SourceNote>
    </Card>
  );
}

function ValueBreakdown({ result }: { result: DcfResult }) {
  const lines = result.equityBridge.lines.filter((l) => l.appliedAmount !== 0);
  const ev = result.enterpriseValue ?? 0;
  const tvShare =
    result.terminalValue.presentValue !== null && ev
      ? result.terminalValue.presentValue / ev
      : null;
  return (
    <Card>
      <CardTitle tip="equityBridge">From cash flows to a share price</CardTitle>
      <dl className="divide-y divide-slate-100 text-sm tabular-nums">
        <Row
          k="Forecast cash flows, in today's dollars"
          term="dcf"
          v={formatCompactCurrency(result.pvOfForecastFcf)}
        />
        <Row
          k="Value after the forecast, in today's dollars"
          term="terminalValue"
          v={formatCompactCurrency(result.terminalValue.presentValue)}
        />
        <Row
          k="Business value (enterprise value)"
          term="equityBridge"
          v={formatCompactCurrency(result.enterpriseValue)}
          strong
        />
        {lines.map((l) => (
          <Row
            key={l.key}
            k={`${l.sign > 0 ? 'Plus' : 'Less'} ${l.label.toLowerCase()}`}
            v={formatCompactCurrency(Math.abs(l.appliedAmount))}
          />
        ))}
        <Row k="Value to shareholders" v={formatCompactCurrency(result.equityValue)} strong />
        <Row k="Per share" term="intrinsicValue" v={formatPrice(result.impliedSharePrice)} strong />
      </dl>
      {tvShare !== null && (
        <SourceNote>
          {formatPct(tvShare, { digits: 0 })} of the business value comes from years after the
          forecast, so the long-run growth and discount rate matter a lot.
        </SourceNote>
      )}
    </Card>
  );
}

function Row({
  k,
  v,
  strong,
  term,
}: {
  k: string;
  v: string;
  strong?: boolean;
  term?: GlossaryKey;
}) {
  return (
    <div className={`flex justify-between gap-4 py-2 ${strong ? 'font-semibold' : ''}`}>
      <dt className={strong ? '' : 'text-slate-600'}>
        <Termed term={term}>{k}</Termed>
      </dt>
      <dd>{v}</dd>
    </div>
  );
}

function SensitivityCard({
  historicals,
  marketData,
  assumptions,
  baseWacc,
  price,
}: {
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  assumptions: DcfAssumptions;
  baseWacc: number | null;
  price: number | null;
}) {
  const grid = useMemo(() => {
    if (baseWacc === null) return null;
    return buildSensitivityGrid({
      rowLabel: 'Discount rate',
      columnLabel: 'Long-run growth',
      baseRow: baseWacc,
      baseColumn: assumptions.terminalValue.perpetuityGrowthRate,
      rowStepCount: 2,
      rowStep: 0.01,
      columnStepCount: 2,
      columnStep: 0.005,
      recompute: (wacc, g) =>
        g >= wacc
          ? null
          : runDcf({
              historicals,
              marketData,
              assumptions: {
                ...assumptions,
                terminalValue: { ...assumptions.terminalValue, perpetuityGrowthRate: g },
              },
              waccOverride: wacc,
            }).impliedSharePrice,
    });
  }, [historicals, marketData, assumptions, baseWacc]);
  if (!grid) return null;
  return (
    <Card>
      <CardTitle tip="sensitivity">How sensitive is the value?</CardTitle>
      <p className="mb-2 text-sm text-slate-600">
        Down the side: discount rate. Across the top: long-run growth.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-center text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-slate-500">
              <th className="w-12 py-2 sm:w-20">
                <span className="sr-only">Discount rate</span>
              </th>
              {grid.columnValues.map((c) => (
                <th key={c} className="py-2 font-medium">
                  {formatPct(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.cells.map((row, i) => (
              <tr key={grid.rowValues[i]} className="border-t border-slate-100">
                <th scope="row" className="py-2 text-left text-xs font-medium text-slate-500">
                  {formatPct(grid.rowValues[i]!)}
                </th>
                {row.map((cell) => {
                  const above =
                    price !== null &&
                    cell.impliedSharePrice !== null &&
                    cell.impliedSharePrice >= price;
                  return (
                    <td
                      key={cell.columnValue}
                      className={`py-2 ${cell.isBaseCase ? 'rounded-md font-semibold ring-2 ring-slate-900' : ''} ${
                        cell.impliedSharePrice === null
                          ? 'text-slate-300'
                          : above
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-rose-50/60 text-rose-800'
                      }`}
                    >
                      {cell.impliedSharePrice === null ? (
                        'n/a'
                      ) : (
                        <>
                          <span className="sm:hidden">
                            ${Math.round(cell.impliedSharePrice).toLocaleString('en-US')}
                          </span>
                          <span className="hidden sm:inline">
                            {formatPrice(cell.impliedSharePrice)}
                          </span>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SourceNote>
        Each cell reruns the model with one discount rate and one long-run growth rate, everything
        else as above.{price !== null ? ' Green cells are at or above the current price.' : ''} n/a
        means growth is at or above the discount rate, where the formula breaks down.
      </SourceNote>
    </Card>
  );
}

function SaveModel({
  ticker,
  signedIn,
  canSave,
  loadedModel,
  assumptions,
  onSaved,
}: RetailValuationProps & { assumptions: DcfAssumptions; onSaved: (id: string) => void }) {
  const [name, setName] = useState('');
  const [state, setState] = useState<{
    status: 'idle' | 'saving' | 'saved' | 'error';
    message?: string;
  }>({
    status: 'idle',
  });

  if (!signedIn) {
    return (
      <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
        <Link
          href={`/login?next=${encodeURIComponent(`/retail/company/${ticker}/valuation`)}`}
          className="font-medium text-emerald-700 hover:underline"
        >
          Sign in
        </Link>{' '}
        to save this model.
      </p>
    );
  }
  if (!canSave) return null;

  async function save(asNewVersion: boolean) {
    setState({ status: 'saving' });
    try {
      if (asNewVersion && loadedModel) {
        const r = await saveModelVersion(loadedModel.id, { assumptions });
        setState({ status: 'saved', message: `Saved as version ${r.version.version}.` });
        track('model_saved', ticker);
      } else {
        const r = await createSavedModel(ticker, {
          name: name.trim() || `${ticker} model`,
          assumptions,
        });
        setState({ status: 'saved', message: 'Saved to My models.' });
        track('model_saved', ticker);
        onSaved(r.model.id);
      }
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiError ? error.message : 'Could not save.',
      });
    }
  }

  return (
    <div className="mt-6 space-y-2 border-t border-slate-100 pt-4">
      {loadedModel?.canWrite ? (
        <button
          type="button"
          onClick={() => save(true)}
          disabled={state.status === 'saving'}
          className="w-full rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          Save new version of &ldquo;{loadedModel.name}&rdquo;
        </button>
      ) : (
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder={`${ticker} model`}
            aria-label="Model name"
            className="min-w-0 flex-1 rounded-full border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
          />
          <button
            type="button"
            onClick={() => save(false)}
            disabled={state.status === 'saving'}
            className="shrink-0 rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            Save model
          </button>
        </div>
      )}
      {state.message && (
        <p
          role="status"
          className={`text-xs ${state.status === 'error' ? 'text-rose-700' : 'text-emerald-700'}`}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
