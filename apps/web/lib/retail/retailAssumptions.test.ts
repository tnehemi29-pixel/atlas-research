import { describe, expect, it } from 'vitest';
import { buildDefaultAssumptions, runDcf } from '@/lib/valuation/engine';
import { buildMarketData } from '@/lib/valuation/marketData';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { makeAnnualHistory, makeOverview } from '@/lib/testing/financialFixtures';
import { needsCostOfDebtAssumption } from '@/lib/valuation/costOfDebtAssumption';
import type { WaccResult } from '@/lib/valuation/types';
import { applyRetailInputs, currentDriverValues, erpForTargetWacc } from './retailAssumptions';

const periods = makeAnnualHistory();
const historicals = deriveHistoricalYears(periods);
const marketData = buildMarketData(makeOverview('RET'), periods);
const defaults = buildDefaultAssumptions(marketData);

const t = <T>(value: T) => ({ value, source: 'calculated' as const, note: '' });

describe('erpForTargetWacc (hand-checked)', () => {
  it('solves the linear WACC formula for ERP', () => {
    // We = 0.8, Wd = 0.2, rf = 4%, beta = 1.2, after-tax kd = 4%.
    // Target 9%: (0.09 − 0.2×0.04)/0.8 = 0.1025; (0.1025 − 0.04)/1.2 = 0.0520833…
    const wacc = {
      riskFreeRate: t(0.04),
      beta: t(1.2),
      equityWeight: t(0.8),
      debtWeight: t(0.2),
      afterTaxCostOfDebt: t(0.04),
    } as unknown as WaccResult;
    expect(erpForTargetWacc(wacc, 0.09)).toBeCloseTo(0.0520833, 6);
  });

  it('returns null without a market value or with zero beta', () => {
    const noWeights = {
      riskFreeRate: t(0.04),
      beta: t(1),
      equityWeight: t(null),
      debtWeight: t(null),
      afterTaxCostOfDebt: t(0.04),
    } as unknown as WaccResult;
    expect(erpForTargetWacc(noWeights, 0.09)).toBeNull();
    const zeroBeta = {
      riskFreeRate: t(0.04),
      beta: t(0),
      equityWeight: t(1),
      debtWeight: t(0),
      afterTaxCostOfDebt: t(null),
    } as unknown as WaccResult;
    expect(erpForTargetWacc(zeroBeta, 0.09)).toBeNull();
  });
});

describe('applyRetailInputs (through the real engine)', () => {
  it('hits the requested discount rate exactly', () => {
    const {
      assumptions,
      marketData: md,
      discountRateError,
    } = applyRetailInputs(defaults, marketData, historicals, {
      discountRate: 0.1,
    });
    expect(discountRateError).toBeNull();
    expect(runDcf({ historicals, marketData: md, assumptions }).wacc.wacc.value).toBeCloseTo(
      0.1,
      10,
    );
  });

  it('applies growth, margin and terminal growth to every forecast year', () => {
    const { assumptions, marketData: md } = applyRetailInputs(defaults, marketData, historicals, {
      revenueGrowth: 0.06,
      operatingMargin: 0.18,
      terminalGrowth: 0.02,
    });
    const r = runDcf({ historicals, marketData: md, assumptions });
    expect(r.forecast.every((f) => Math.abs(f.revenueGrowth - 0.06) < 1e-12)).toBe(true);
    expect(r.forecast.every((f) => Math.abs(f.ebitMargin - 0.18) < 1e-12)).toBe(true);
    const values = currentDriverValues(r, assumptions);
    expect(values.terminalGrowth).toBe(0.02);
    expect(values.revenueGrowth).toBeCloseTo(0.06, 12);
  });

  it('with no inputs, matches the default engine run', () => {
    const { assumptions, marketData: md } = applyRetailInputs(
      defaults,
      marketData,
      historicals,
      {},
    );
    expect(runDcf({ historicals, marketData: md, assumptions }).impliedSharePrice).toBe(
      runDcf({
        historicals,
        marketData,
        assumptions: {
          ...defaults,
          terminalValue: { ...defaults.terminalValue, method: 'perpetuityGrowth' },
        },
      }).impliedSharePrice,
    );
  });

  it('uses a typed share price as price and market value when none was retrieved', () => {
    const noQuote = { ...marketData, currentSharePrice: null, marketCapitalization: null };
    const blocked = runDcf({
      historicals,
      marketData: noQuote,
      assumptions: buildDefaultAssumptions(noQuote),
    });
    expect(blocked.isValid).toBe(false);

    const { assumptions, marketData: md } = applyRetailInputs(
      buildDefaultAssumptions(noQuote),
      noQuote,
      historicals,
      {
        sharePrice: 40,
      },
    );
    expect(md.currentSharePrice).toBe(40);
    expect(assumptions.wacc.marketCapOverride).toBe(40 * marketData.dilutedSharesOutstanding!);
    const r = runDcf({ historicals, marketData: md, assumptions });
    expect(r.isValid).toBe(true);
    expect(r.currentSharePrice).toBe(40);
  });

  it('runs once a borrowing rate is typed for a filing without interest expense', () => {
    const noInterest = periods.map((p) => ({
      ...p,
      incomeStatement: { ...p.incomeStatement, interestExpense: null },
    }));
    const years = deriveHistoricalYears(noInterest);
    const md = buildMarketData(makeOverview('RET'), noInterest);
    const run = (costOfDebt: number | null) => {
      const x = applyRetailInputs(buildDefaultAssumptions(md), md, years, { costOfDebt });
      return runDcf({ historicals: years, marketData: x.marketData, assumptions: x.assumptions });
    };
    expect(needsCostOfDebtAssumption(run(null).issues)).toBe(true);
    const typed = run(0.045);
    expect(needsCostOfDebtAssumption(typed.issues)).toBe(false);
    expect(typed.wacc.preTaxCostOfDebt.value).toBe(0.045);
    expect(typed.impliedSharePrice).not.toBeNull();
  });

  it('refuses a discount rate that needs a negative risk premium', () => {
    const { discountRateError, assumptions } = applyRetailInputs(
      defaults,
      marketData,
      historicals,
      { discountRate: 0.01 },
    );
    expect(discountRateError).toMatch(/higher/);
    expect(assumptions.wacc.equityRiskPremium).toBe(defaults.wacc.equityRiskPremium);
  });
});
