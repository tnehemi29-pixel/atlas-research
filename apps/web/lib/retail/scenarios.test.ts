import { describe, expect, it } from 'vitest';
import { runDcf, buildDefaultAssumptions } from '@/lib/valuation/engine';
import { DEFAULT_BEAR_DELTAS } from '@/lib/valuation/scenarios';
import { buildMarketData } from '@/lib/valuation/marketData';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { makeAnnualHistory, makeOverview } from '@/lib/testing/financialFixtures';
import { runRetailScenarios, scenarioRange } from './scenarios';

const periods = makeAnnualHistory();
const historicals = deriveHistoricalYears(periods);
const marketData = buildMarketData(makeOverview('SCEN'), periods);

describe('runRetailScenarios', () => {
  const assumptions = buildDefaultAssumptions(marketData);
  const set = runRetailScenarios({ historicals, marketData, assumptions });

  it('matches the shared engine exactly for each case', () => {
    expect(set.base.impliedSharePrice).toBe(
      runDcf({ historicals, marketData, assumptions }).impliedSharePrice,
    );
    expect(set.bear.impliedSharePrice).toBe(
      runDcf({ historicals, marketData, assumptions, scenarioDeltas: DEFAULT_BEAR_DELTAS })
        .impliedSharePrice,
    );
  });

  it('orders the range low <= base <= high', () => {
    const range = scenarioRange(set);
    expect(range).not.toBeNull();
    expect(range!.low).toBeLessThanOrEqual(range!.base);
    expect(range!.base).toBeLessThanOrEqual(range!.high);
  });

  it('returns no range when a case has no price', () => {
    const broken = { ...set, bull: { ...set.bull, impliedSharePrice: null } };
    expect(scenarioRange(broken)).toBeNull();
  });
});
