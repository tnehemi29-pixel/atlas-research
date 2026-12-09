import { runDcf } from './engine';
import { computeHistoricalAverages } from './historicalAverages';
import type { DcfAssumptions, DcfMarketData, DcfResult, HistoricalYear } from './types';

/**
 * "What You Have to Believe": a reverse DCF.
 *
 * A normal DCF takes assumptions and produces a price. This runs the same
 * engine (runDcf, unchanged) backwards: it finds the single value of one
 * assumption that makes the model's implied share price equal today's
 * market price, holding every other assumption at its base value.
 *
 * Method, so anyone can reproduce a result:
 *  1. Evaluate the price at evenly spaced points across a fixed range.
 *  2. Take the first interval where (model price - market price) changes sign.
 *  3. Bisect that interval until it is narrower than 0.0001 (0.01 points).
 * If no sign change exists in the range, the answer is "outside the range"
 * with the direction, never an extrapolated number.
 *
 * Nothing here is estimated or fitted: every number comes from running
 * runDcf with one input changed.
 */

export type SolvedDriver = 'revenueGrowth' | 'operatingMargin' | 'wacc' | 'terminalGrowth';

export interface ImpliedAssumption {
  driver: SolvedDriver;
  /** The value the market price implies, or null when none in the range works. */
  impliedValue: number | null;
  /** What the base case uses for the same assumption (for comparison). */
  baseValue: number | null;
  /** Historical reference where one exists (average growth or margin). */
  historicalValue: number | null;
  /** When impliedValue is null: whether the market needs more than the top of the range or less than the bottom. */
  outOfRange: 'above' | 'below' | null;
  /** The range searched, so the reader can see the limits. */
  searchRange: [number, number];
  /** Model price at impliedValue minus market price; ~0 when solved. */
  residual: number | null;
}

export interface DriverSensitivity {
  driver: SolvedDriver;
  /** Size of the move tested, e.g. 0.01 = one percentage point. */
  step: number;
  priceIfLower: number | null;
  priceIfHigher: number | null;
  /** |priceIfHigher - priceIfLower|: how much this assumption moves the answer. */
  swing: number | null;
}

export interface ReverseDcfResult {
  marketPrice: number | null;
  baseImpliedPrice: number | null;
  forecastYears: number;
  implied: ImpliedAssumption[];
  /** Sorted by swing, largest first. */
  sensitivities: DriverSensitivity[];
  /** Share of enterprise value that comes from the terminal value (beyond the forecast). */
  terminalValueShareOfEv: number | null;
  /** Why nothing could be solved, if so. */
  blockedReason: string | null;
}

const GRID_POINTS = 60;
/** Width of the final bracket on the assumption itself (1e-7 = 0.00001 percentage points). */
const TOLERANCE = 1e-7;
const MAX_ITERATIONS = 60;

interface Inputs {
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  assumptions: DcfAssumptions;
}

function constantGrowth(a: DcfAssumptions, g: number): DcfAssumptions {
  return {
    ...a,
    revenue: {
      ...a.revenue,
      method: 'userGrowth',
      userGrowthRates: Array(a.forecastYears).fill(g),
    },
  };
}

function constantMargin(a: DcfAssumptions, m: number): DcfAssumptions {
  return { ...a, margin: { ...a.margin, method: 'user', userMargin: m } };
}

function withTerminalGrowth(a: DcfAssumptions, g: number): DcfAssumptions {
  return {
    ...a,
    terminalValue: { ...a.terminalValue, method: 'perpetuityGrowth', perpetuityGrowthRate: g },
  };
}

/** Price as a function of one driver's value. */
function pricer(inputs: Inputs, driver: SolvedDriver): (x: number) => number | null {
  const { historicals, marketData, assumptions } = inputs;
  const run = (a: DcfAssumptions, waccOverride?: number) =>
    runDcf({ historicals, marketData, assumptions: a, waccOverride }).impliedSharePrice;
  switch (driver) {
    case 'revenueGrowth':
      return (x) => run(constantGrowth(assumptions, x));
    case 'operatingMargin':
      return (x) => run(constantMargin(assumptions, x));
    case 'wacc':
      return (x) => run(assumptions, x);
    case 'terminalGrowth':
      return (x) => run(withTerminalGrowth(assumptions, x));
  }
}

/** Deterministic grid scan then bisection. Exported for tests. */
export function solveForPrice(
  price: (x: number) => number | null,
  target: number,
  range: [number, number],
): { value: number | null; residual: number | null; outOfRange: 'above' | 'below' | null } {
  const [lo, hi] = range;
  const xs = Array.from({ length: GRID_POINTS + 1 }, (_, i) => lo + ((hi - lo) * i) / GRID_POINTS);
  const fs = xs.map((x) => {
    const p = price(x);
    return p === null || !Number.isFinite(p) ? null : p - target;
  });

  for (let i = 0; i < xs.length - 1; i += 1) {
    const f0 = fs[i];
    const f1 = fs[i + 1];
    if (f0 === null || f0 === undefined || f1 === null || f1 === undefined) continue;
    if (f0 === 0) return { value: xs[i]!, residual: 0, outOfRange: null };
    if (Math.sign(f0) === Math.sign(f1)) continue;
    let a = xs[i]!;
    let b = xs[i + 1]!;
    let fa = f0;
    for (let n = 0; n < MAX_ITERATIONS && b - a > TOLERANCE; n += 1) {
      const mid = (a + b) / 2;
      const fm = price(mid);
      if (fm === null) break;
      const fmid = fm - target;
      if (Math.sign(fmid) === Math.sign(fa)) {
        a = mid;
        fa = fmid;
      } else {
        b = mid;
      }
    }
    const value = (a + b) / 2;
    const p = price(value);
    return { value, residual: p === null ? null : p - target, outOfRange: null };
  }

  // No crossing. Work out which side the market sits on from the valid points.
  const valid = fs.filter((f): f is number => f !== null);
  if (valid.length === 0) return { value: null, residual: null, outOfRange: null };
  const allBelowTarget = valid.every((f) => f < 0);
  const allAboveTarget = valid.every((f) => f > 0);
  // Is price increasing in x? Compare first and last valid points.
  const firstIdx = fs.findIndex((f) => f !== null);
  const lastIdx = fs.length - 1 - [...fs].reverse().findIndex((f) => f !== null);
  const increasing = (fs[lastIdx] as number) >= (fs[firstIdx] as number);
  let outOfRange: 'above' | 'below' | null = null;
  if (allBelowTarget) outOfRange = increasing ? 'above' : 'below';
  if (allAboveTarget) outOfRange = increasing ? 'below' : 'above';
  return { value: null, residual: null, outOfRange };
}

function baseWacc(result: DcfResult): number | null {
  return result.wacc.wacc.value;
}

export function runReverseDcf(inputs: Inputs): ReverseDcfResult {
  const { historicals, marketData, assumptions } = inputs;
  const base = runDcf({ historicals, marketData, assumptions });
  const averages = computeHistoricalAverages(historicals);
  const marketPrice = marketData.currentSharePrice;
  const wacc = baseWacc(base);

  const empty: ReverseDcfResult = {
    marketPrice,
    baseImpliedPrice: base.impliedSharePrice,
    forecastYears: assumptions.forecastYears,
    implied: [],
    sensitivities: [],
    terminalValueShareOfEv: null,
    blockedReason: null,
  };
  if (marketPrice === null || marketPrice <= 0)
    return { ...empty, blockedReason: 'No current market price is available to work back from.' };
  if (!base.isValid || base.impliedSharePrice === null || wacc === null)
    return {
      ...empty,
      blockedReason:
        'The base valuation could not be completed, so there is nothing to work backwards from. See the issues on the valuation tab.',
    };

  // Base values are averages over the forecast years, the same shape as the
  // constant value being solved for, so the two compare like for like.
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const baseGrowth = mean(base.forecast.map((y) => y.revenueGrowth));
  const baseMargin = mean(base.forecast.map((y) => y.ebitMargin));
  const baseTg =
    assumptions.terminalValue.method === 'perpetuityGrowth'
      ? assumptions.terminalValue.perpetuityGrowthRate
      : base.terminalValue.impliedPerpetuityGrowth;

  const tgCeiling = Math.min(0.06, wacc - 0.005);
  const specs: Array<{
    driver: SolvedDriver;
    range: [number, number];
    baseValue: number | null;
    historicalValue: number | null;
  }> = [
    {
      driver: 'revenueGrowth',
      range: [-0.2, 0.5],
      baseValue: baseGrowth,
      historicalValue: averages.growth,
    },
    {
      driver: 'operatingMargin',
      range: [-0.1, 0.7],
      baseValue: baseMargin,
      historicalValue: averages.margin,
    },
    { driver: 'wacc', range: [0.03, 0.2], baseValue: wacc, historicalValue: null },
    {
      driver: 'terminalGrowth',
      range: [-0.03, tgCeiling],
      baseValue: baseTg,
      historicalValue: null,
    },
  ];

  const implied: ImpliedAssumption[] = specs.map((spec) => {
    const solved = solveForPrice(pricer(inputs, spec.driver), marketPrice, spec.range);
    return {
      driver: spec.driver,
      impliedValue: solved.value,
      baseValue: spec.baseValue,
      historicalValue: spec.historicalValue,
      outOfRange: solved.outOfRange,
      searchRange: spec.range,
      residual: solved.residual,
    };
  });

  // Sensitivities: move one driver either way from its base value.
  const steps: Record<SolvedDriver, number> = {
    revenueGrowth: 0.01,
    operatingMargin: 0.01,
    wacc: 0.005,
    terminalGrowth: 0.005,
  };
  const sensitivities: DriverSensitivity[] = specs
    .map((spec) => {
      const step = steps[spec.driver];
      const b = spec.baseValue;
      if (b === null)
        return { driver: spec.driver, step, priceIfLower: null, priceIfHigher: null, swing: null };
      const price = pricer(inputs, spec.driver);
      const low = price(b - step);
      const high = spec.driver === 'terminalGrowth' && b + step >= wacc ? null : price(b + step);
      return {
        driver: spec.driver,
        step,
        priceIfLower: low,
        priceIfHigher: high,
        swing: low !== null && high !== null ? Math.abs(high - low) : null,
      };
    })
    .sort((x, y) => (y.swing ?? -1) - (x.swing ?? -1));

  const tvShare =
    base.enterpriseValue && base.terminalValue.presentValue !== null && base.enterpriseValue > 0
      ? base.terminalValue.presentValue / base.enterpriseValue
      : null;

  return {
    marketPrice,
    baseImpliedPrice: base.impliedSharePrice,
    forecastYears: assumptions.forecastYears,
    implied,
    sensitivities,
    terminalValueShareOfEv: tvShare,
    blockedReason: null,
  };
}
