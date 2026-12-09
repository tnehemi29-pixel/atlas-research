import { runDcf } from '@/lib/valuation/engine';
import { DEFAULT_BEAR_DELTAS, DEFAULT_BULL_DELTAS } from '@/lib/valuation/scenarios';
import type {
  DcfAssumptions,
  DcfMarketData,
  DcfResult,
  HistoricalYear,
} from '@/lib/valuation/types';

/**
 * Bear / base / bull for Retail. A thin wrapper over the shared DCF engine
 * and the shared default scenario deltas, so Retail and Enterprise produce
 * identical numbers for identical inputs. Pure, so the browser can rerun it
 * when a user moves a slider.
 */

export interface RetailScenarioSet {
  bear: DcfResult;
  base: DcfResult;
  bull: DcfResult;
}

export function runRetailScenarios(input: {
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  assumptions: DcfAssumptions;
}): RetailScenarioSet {
  return {
    bear: runDcf({ ...input, scenarioDeltas: DEFAULT_BEAR_DELTAS }),
    base: runDcf(input),
    bull: runDcf({ ...input, scenarioDeltas: DEFAULT_BULL_DELTAS }),
  };
}

export interface ValueRange {
  low: number;
  base: number;
  high: number;
}

/** The bear-to-bull range of implied prices, or null when any case is invalid.
 * Low and high are sorted, since a bull case can come out below the bear case
 * when the shifted discount rate outweighs the operating changes. */
export function scenarioRange(set: RetailScenarioSet): ValueRange | null {
  const bear = set.bear.impliedSharePrice;
  const base = set.base.impliedSharePrice;
  const bull = set.bull.impliedSharePrice;
  if (bear === null || base === null || bull === null) return null;
  if (![bear, base, bull].every(Number.isFinite)) return null;
  return { low: Math.min(bear, bull, base), base, high: Math.max(bear, bull, base) };
}
