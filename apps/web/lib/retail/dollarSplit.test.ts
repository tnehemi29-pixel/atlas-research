import { describe, expect, it } from 'vitest';
import type { FinancialPeriodData } from '@erp/types';
import { splitHundredDollars } from './dollarSplit';

function year(
  fiscalYear: number,
  income: Partial<FinancialPeriodData['incomeStatement']>,
): FinancialPeriodData {
  return {
    fiscalYear,
    fiscalPeriod: 'FY',
    periodType: 'annual',
    filingType: '10-K',
    incomeStatement: {
      revenue: null,
      grossProfit: null,
      operatingIncome: null,
      netIncome: null,
      ...income,
    },
  } as FinancialPeriodData;
}

describe('splitHundredDollars', () => {
  it('splits sales into parts that add up to $100', () => {
    const split = splitHundredDollars([
      year(2024, { revenue: 100, netIncome: 10 }),
      year(2025, { revenue: 200, grossProfit: 90, operatingIncome: 50, netIncome: 30 }),
    ])!;
    expect(split.basis).toBe('FY2025 10-K');
    expect(split.profit).toBeCloseTo(15);
    expect(split.priorProfit).toBeCloseTo(10);
    expect(split.parts!.map((p) => Number(p.dollars.toFixed(6)))).toEqual([55, 20, 10, 15]);
    expect(split.parts!.reduce((s, p) => s + p.dollars, 0)).toBeCloseTo(100);
  });

  it('gives no breakdown for a loss or a tax benefit, but still reports profit', () => {
    const loss = splitHundredDollars([
      year(2025, { revenue: 100, grossProfit: 20, operatingIncome: -5, netIncome: -8 }),
    ])!;
    expect(loss.parts).toBeNull();
    expect(loss.profit).toBeCloseTo(-8);
    const benefit = splitHundredDollars([
      year(2025, { revenue: 100, grossProfit: 40, operatingIncome: 10, netIncome: 12 }),
    ])!;
    expect(benefit.parts).toBeNull();
  });

  it('gives no breakdown when gross profit is not reported (banks)', () => {
    const bank = splitHundredDollars([year(2025, { revenue: 100, netIncome: 30 })])!;
    expect(bank.parts).toBeNull();
    expect(bank.priorProfit).toBeNull();
  });

  it('returns null without revenue or net income', () => {
    expect(splitHundredDollars([])).toBeNull();
    expect(splitHundredDollars([year(2025, { revenue: 0, netIncome: 1 })])).toBeNull();
    expect(splitHundredDollars([year(2025, { revenue: 100 })])).toBeNull();
  });
});
