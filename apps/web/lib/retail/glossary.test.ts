import { describe, expect, it } from 'vitest';
import { GLOSSARY, LESSON_GROUPS, lessonHref, type GlossaryKey } from './glossary';
import {
  calculateFreeCashFlow,
  grossMargin,
  growthRate,
  netDebt,
  netMargin,
  operatingMargin,
  safeDivide,
} from '@/lib/analytics/ratios';
import { discountFactor, presentValue } from '@/lib/valuation/discounting';
import { perpetuityGrowthTerminalValue } from '@/lib/valuation/terminalValue';
import {
  computeAfterTaxCostOfDebt,
  computeCostOfEquity,
  computeWacc,
} from '@/lib/valuation/wacc';
import { computeEquityValue, computeImpliedSharePrice } from '@/lib/valuation/bridge';
import { buildDefaultAssumptions } from '@/lib/valuation/engine';
import { DEFAULT_BEAR_DELTAS, DEFAULT_BULL_DELTAS } from '@/lib/valuation/scenarios';

const text = (key: GlossaryKey) => {
  const e: { short: string; more?: string; example?: string } = GLOSSARY[key];
  return [e.short, e.more, e.example].join(' ');
};
const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits).replace(/\.0+$/, '')}%`;

describe('Learn page structure', () => {
  it('lists every lesson exactly once', () => {
    const listed = LESSON_GROUPS.flatMap((g) => g.keys);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(Object.keys(GLOSSARY).sort());
  });

  it('links to an anchor named after the key', () => {
    expect(lessonHref('wacc')).toBe('/retail/learn#wacc');
  });

  it('gives every lesson a term and a short definition', () => {
    for (const [key, entry] of Object.entries(GLOSSARY)) {
      expect(entry.term.length, key).toBeGreaterThan(0);
      expect(entry.short.length, key).toBeGreaterThan(10);
    }
  });
});

// Each worked example is recomputed with the same functions the app uses,
// and the result must appear in the lesson text as written.
describe('worked examples match the shared formulas', () => {
  it('revenue growth', () => {
    expect(pct(growthRate(230, 200)!)).toBe('15%');
    expect(text('revenueGrowth')).toContain('= 15%');
  });

  it('CAGR', () => {
    const cagr = Math.pow(121 / 100, 1 / 2) - 1;
    expect(cagr).toBeCloseTo(0.1, 10);
    expect(text('revenueCagr')).toContain('the CAGR is 10% a year');
  });

  it('margins', () => {
    expect(pct(grossMargin(40, 100)!)).toBe('40%');
    expect(text('grossMargin')).toContain('gross margin 40%');
    expect(pct(operatingMargin(12, 100)!)).toBe('12%');
    expect(text('operatingMargin')).toContain('operating margin 12%');
    expect(pct(netMargin(8, 100)!)).toBe('8%');
    expect(text('netMargin')).toContain('net margin 8%');
  });

  it('free cash flow (Costco FY2024 reported figures)', () => {
    expect(calculateFreeCashFlow(11.34, 4.71)!).toBeCloseTo(6.63, 10);
    expect(text('freeCashFlow')).toContain('$6.63B');
  });

  it('net debt and debt to EBITDA', () => {
    expect(netDebt(50, 20)).toBe(30);
    expect(netDebt(10, 25)).toBe(-15);
    expect(text('netDebt')).toContain('net debt $30M');
    expect(text('netDebt')).toContain('net debt −$15M');
    expect(safeDivide(300, 100)).toBe(3);
    expect(text('debtToEbitda')).toContain('3.0×');
  });

  it('discounting one year', () => {
    expect(presentValue(110, discountFactor(0.1, 1))!).toBeCloseTo(100, 10);
    expect(text('dcf')).toContain('= $100 today');
  });

  it('WACC, cost of equity and cost of debt', () => {
    expect(computeWacc(0.09, 0.04, 0.8, 0.2)!).toBeCloseTo(0.08, 12);
    expect(text('wacc')).toContain('= 8.0%');
    expect(computeCostOfEquity(0.045, 1.2, 0.05)).toBeCloseTo(0.105, 12);
    expect(text('costOfEquity')).toContain('= 10.5%');
    expect(computeAfterTaxCostOfDebt(0.06, 0.21)!).toBeCloseTo(0.0474, 12);
    expect(text('costOfDebt')).toContain('= 4.74%');
  });

  it('terminal value and its sensitivity to growth', () => {
    const base = perpetuityGrowthTerminalValue(100, 0.09, 0.025)!;
    const higher = perpetuityGrowthTerminalValue(100, 0.09, 0.03)!;
    expect(Math.round(base)).toBe(1577);
    expect(Math.round(higher)).toBe(1717);
    expect(Math.round((higher / base - 1) * 100)).toBe(9);
    expect(text('terminalValue')).toContain('≈ $1,577M');
    expect(text('terminalValue')).toContain('≈ $1,717M, about 9% more');
  });

  it('equity bridge', () => {
    const equity = computeEquityValue(10, 0.5, 2)!;
    expect(equity).toBe(8.5);
    expect(computeImpliedSharePrice(equity * 1e9, 100e6)).toBe(85);
    expect(text('equityBridge')).toContain('$8.5B');
    expect(text('equityBridge')).toContain('$85 a share');
  });

  it('upside, market cap and multiples', () => {
    expect(60 / 50 - 1).toBeCloseTo(0.2, 12);
    expect(text('upside')).toContain('+20%');
    expect(50 * 100e6).toBe(5e9);
    expect(text('marketCap')).toContain('market cap $5B');
    expect(50 / 2.5).toBe(20);
    expect(text('peRatio')).toContain('20×');
    expect((5e9 + 1e9) / 600e6).toBeCloseTo(10, 12);
    expect(text('evToEbitda')).toContain('10×');
    expect(6e9 / 3e9).toBe(2);
    expect(text('evToSales')).toContain('2×');
  });
});

// Lessons that state Atlas's own settings must match the engine.
describe('stated defaults match the engine', () => {
  const d = buildDefaultAssumptions({ beta: null } as never);

  it('forecast length, risk-free rate, premium, long-run growth, beta', () => {
    expect(d.forecastYears).toBe(5);
    expect(text('dcf')).toContain('five years');
    expect(pct(d.wacc.riskFreeRate)).toBe('4.5%');
    expect(text('riskFreeRate')).toContain('fixed 4.5%');
    expect(pct(d.wacc.equityRiskPremium)).toBe('5%');
    expect(text('equityRiskPremium')).toContain('starts at 5%');
    expect(pct(d.terminalValue.perpetuityGrowthRate)).toBe('2.5%');
    expect(text('terminalGrowth')).toContain('starts at 2.5%');
    expect(d.wacc.beta).toBe(1);
    expect(text('beta')).toContain('beta of 1.0');
  });

  it('bear and bull deltas', () => {
    expect(DEFAULT_BEAR_DELTAS).toEqual({
      revenueGrowthDelta: -0.03,
      marginDelta: -0.02,
      equityRiskPremiumDelta: 0.015,
    });
    expect(DEFAULT_BULL_DELTAS).toEqual({
      revenueGrowthDelta: 0.03,
      marginDelta: 0.02,
      equityRiskPremiumDelta: -0.01,
    });
    const s = text('scenarios');
    expect(s).toContain('Bear takes 3 points off revenue growth and 2 points off operating margin');
    expect(s).toContain('adds 1.5 points to the equity risk premium');
    expect(s).toContain('Bull adds 3 points to growth and 2 to margin and takes 1 point off');
  });
});
