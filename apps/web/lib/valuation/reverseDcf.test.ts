import { describe, expect, it } from 'vitest';
import { runReverseDcf, solveForPrice } from './reverseDcf';
import { buildDefaultAssumptions, runDcf } from './engine';
import { buildMarketData } from './marketData';
import { deriveHistoricalYears } from './historicals';
import { makeAnnualHistory, makeOverview } from '@/lib/testing/financialFixtures';
import type { DcfAssumptions } from './types';

describe('solveForPrice (analytic check)', () => {
  it('finds x for price(x) = 100 / (x - 0.02) = 2,000, which is x = 0.07 by hand', () => {
    const r = solveForPrice((x) => (x > 0.02 ? 100 / (x - 0.02) : null), 2_000, [0.03, 0.2]);
    expect(r.value).toBeCloseTo(0.07, 4);
    expect(r.outOfRange).toBeNull();
  });

  it('reports the side when the target is outside the range, never an extrapolated value', () => {
    // price(x) = 10x is at most 2 on [0, 0.2]; a target of 5 needs x = 0.5.
    expect(solveForPrice((x) => 10 * x, 5, [0, 0.2])).toEqual({
      value: null,
      residual: null,
      outOfRange: 'above',
    });
    // Decreasing function: needing a higher price means a lower x.
    expect(solveForPrice((x) => 1 - x, 5, [0, 0.2]).outOfRange).toBe('below');
  });
});

describe('runReverseDcf (round trips through the real engine)', () => {
  const periods = makeAnnualHistory();
  const historicals = deriveHistoricalYears(periods);
  const overview = makeOverview('WYHTB');
  const marketData0 = buildMarketData(overview, periods);
  const assumptions = buildDefaultAssumptions(marketData0);

  /** Sets the market price to whatever the engine gives for `tweak`. */
  function priceFor(tweak: (a: DcfAssumptions) => DcfAssumptions, waccOverride?: number) {
    return runDcf({
      historicals,
      marketData: marketData0,
      assumptions: tweak(assumptions),
      waccOverride,
    }).impliedSharePrice!;
  }

  it('recovers a constant 9% revenue growth that was used to set the market price', () => {
    const target = priceFor((a) => ({
      ...a,
      revenue: {
        ...a.revenue,
        method: 'userGrowth',
        userGrowthRates: Array(a.forecastYears).fill(0.09),
      },
    }));
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: target },
      assumptions,
    });
    const growth = r.implied.find((i) => i.driver === 'revenueGrowth')!;
    expect(growth.impliedValue).toBeCloseTo(0.09, 3);
    // Bracket narrower than 1e-7 on the assumption: the price gap is a fraction of a cent.
    expect(Math.abs(growth.residual!)).toBeLessThan(0.001);
  });

  it('recovers a constant 25% operating margin', () => {
    const target = priceFor((a) => ({
      ...a,
      margin: { ...a.margin, method: 'user', userMargin: 0.25 },
    }));
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: target },
      assumptions,
    });
    expect(r.implied.find((i) => i.driver === 'operatingMargin')!.impliedValue).toBeCloseTo(
      0.25,
      3,
    );
  });

  it('recovers an 11% discount rate', () => {
    const target = priceFor((a) => a, 0.11);
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: target },
      assumptions,
    });
    expect(r.implied.find((i) => i.driver === 'wacc')!.impliedValue).toBeCloseTo(0.11, 3);
  });

  it('recovers a 1.5% terminal growth rate', () => {
    const target = priceFor((a) => ({
      ...a,
      terminalValue: { ...a.terminalValue, perpetuityGrowthRate: 0.015 },
    }));
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: target },
      assumptions,
    });
    expect(r.implied.find((i) => i.driver === 'terminalGrowth')!.impliedValue).toBeCloseTo(
      0.015,
      3,
    );
  });

  it('when the market price equals the base price, implied growth matches the base growth', () => {
    const base = runDcf({ historicals, marketData: marketData0, assumptions });
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: base.impliedSharePrice },
      assumptions,
    });
    const g = r.implied.find((i) => i.driver === 'revenueGrowth')!;
    // Default assumptions grow at the historical average, constant each year.
    expect(g.impliedValue).toBeCloseTo(g.baseValue!, 3);
  });

  it('is deterministic: the same inputs give identical output', () => {
    const md = { ...marketData0, currentSharePrice: 42 };
    expect(runReverseDcf({ historicals, marketData: md, assumptions })).toEqual(
      runReverseDcf({ historicals, marketData: md, assumptions }),
    );
  });

  it('ranks drivers by how much they move the price, and reports the terminal value share', () => {
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: 42 },
      assumptions,
    });
    const swings = r.sensitivities.map((s) => s.swing!);
    expect([...swings].sort((a, b) => b - a)).toEqual(swings);
    expect(r.terminalValueShareOfEv).toBeGreaterThan(0);
    expect(r.terminalValueShareOfEv).toBeLessThan(1);
  });

  it('says why when there is no market price', () => {
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: null },
      assumptions,
    });
    expect(r.implied).toEqual([]);
    expect(r.blockedReason).toMatch(/market price/);
  });

  it('reports out of range for an absurd market price instead of a made-up number', () => {
    const r = runReverseDcf({
      historicals,
      marketData: { ...marketData0, currentSharePrice: 1_000_000 },
      assumptions,
    });
    const g = r.implied.find((i) => i.driver === 'revenueGrowth')!;
    expect(g.impliedValue).toBeNull();
    expect(g.outOfRange).toBe('above');
  });
});
