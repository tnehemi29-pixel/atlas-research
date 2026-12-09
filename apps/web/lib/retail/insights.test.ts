import { describe, expect, it } from 'vitest';
import { buildRetailMetrics, deriveRetailRisks } from './insights';
import { makeAnnualHistory, makeAnnualPeriod } from '@/lib/testing/financialFixtures';

describe('buildRetailMetrics (hand-checked against the fixture)', () => {
  // Fixture: 5 years of 5% growth to $1.0B in FY2025; operating margin 20%;
  // debt = 10% of revenue; cash 15%; D&A 5%; FCF 16%.
  const metrics = Object.fromEntries(
    buildRetailMetrics(makeAnnualHistory()).map((m) => [m.key, m]),
  );

  it('computes growth, margin and cash flow from the latest filed year', () => {
    expect(metrics.revenue!.value).toBeCloseTo(1e9, 0);
    expect(metrics.revenueGrowth!.value).toBeCloseTo(0.05, 10);
    // FY2022 -> FY2025 at 5% a year: CAGR 5%.
    expect(metrics.revenueCagr!.value).toBeCloseTo(0.05, 10);
    expect(metrics.operatingMargin!.value).toBeCloseTo(0.2, 10);
    expect(metrics.freeCashFlow!.value).toBeCloseTo(0.16e9, 0);
  });

  it('net debt is debt minus cash: 0.10B - 0.15B = -0.05B', () => {
    expect(metrics.netDebt!.value).toBeCloseTo(-0.05e9, 0);
  });

  it('debt/EBITDA = 0.10 / (0.20 + 0.05) = 0.4x', () => {
    expect(metrics.debtToEbitda!.value).toBeCloseTo(0.4, 10);
  });

  it('every metric names its year and source id', () => {
    for (const m of Object.values(metrics)) expect(m.sourceId).toMatch(/^fin:FY2025:/);
  });

  it('returns nothing without annual data', () => {
    expect(buildRetailMetrics([])).toEqual([]);
  });
});

describe('deriveRetailRisks', () => {
  it('flags nothing for a steady, profitable, low-debt company', () => {
    expect(deriveRetailRisks({ periods: makeAnnualHistory() })).toEqual([]);
  });

  it('flags a revenue decline with the numbers', () => {
    const periods = [makeAnnualPeriod(2024, 1_000), makeAnnualPeriod(2025, 850)];
    const [risk] = deriveRetailRisks({ periods });
    expect(risk).toMatchObject({ key: 'revenueDecline', severity: 'high' });
    expect(risk!.detail).toContain('15.0%');
  });

  it('flags cash burn in 2 of 3 years', () => {
    const periods = [2023, 2024, 2025].map((y, i) =>
      makeAnnualPeriod(y, 1_000 + i, { cashFlow: { freeCashFlow: i === 1 ? 10 : -10 } }),
    );
    expect(deriveRetailRisks({ periods }).map((r) => r.key)).toContain('negativeFcf');
  });

  it('flags leverage above 3x EBITDA (net debt 400 vs EBITDA 100 = 4x)', () => {
    const periods = [
      makeAnnualPeriod(2025, 400, {
        balanceSheet: { shortTermDebt: 0, longTermDebt: 400, cashAndEquivalents: 0 },
        incomeStatement: { operatingIncome: 80 },
        cashFlow: { depreciationAmortization: 20 },
      }),
    ];
    const risk = deriveRetailRisks({ periods }).find((r) => r.key === 'highLeverage');
    expect(risk?.detail).toContain('4.0×');
    expect(risk?.severity).toBe('medium');
  });

  it('flags weak interest coverage (operating income 100 / interest 50 = 2x)', () => {
    const periods = [
      makeAnnualPeriod(2025, 1_000, {
        incomeStatement: { operatingIncome: 100, interestExpense: 50 },
      }),
    ];
    expect(
      deriveRetailRisks({ periods }).find((r) => r.key === 'lowInterestCoverage')?.detail,
    ).toContain('2.0×');
  });

  it('flags dilution above 3% a year and a net loss, and sorts high before medium', () => {
    const periods = [2022, 2023, 2024, 2025].map((y, i) =>
      makeAnnualPeriod(y, 1_000 * (1 - 0.2 * Math.max(0, i - 2)), {
        incomeStatement: { dilutedSharesOutstanding: 100 * Math.pow(1.1, i), netIncome: -5 },
      }),
    );
    const keys = deriveRetailRisks({ periods }).map((r) => r.key);
    expect(keys).toEqual(expect.arrayContaining(['dilution', 'netLoss', 'revenueDecline']));
    expect(keys[0]).toBe('revenueDecline');
  });
});
