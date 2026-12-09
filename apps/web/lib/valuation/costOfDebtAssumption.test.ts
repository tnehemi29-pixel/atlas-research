import { describe, expect, it } from 'vitest';
import {
  MAX_COST_OF_DEBT_SOURCE_LENGTH,
  describeCostOfDebtProvenance,
  needsCostOfDebtAssumption,
  parseCostOfDebtPercentInput,
  validateCostOfDebtAssumptionDraft,
  validateCostOfDebtSource,
} from './costOfDebtAssumption';
import { buildDefaultAssumptions } from './engine';
import { validateDcfInputs } from './validate';
import {
  buildWaccResult,
  computeAfterTaxCostOfDebt,
  computeCostOfEquity,
  computeWacc,
} from './wacc';
import type { DcfMarketData, WaccAssumptions } from './types';

describe('parseCostOfDebtPercentInput', () => {
  it.each([
    ['4.5', 0.045],
    ['4.50', 0.045],
    [' 4.5% ', 0.045],
    ['.5', 0.005],
    ['0', 0],
    ['100', 1],
    ['6.35', 0.0635],
  ])('accepts %j as ratio %s', (text, ratio) => {
    expect(parseCostOfDebtPercentInput(text)).toEqual({ ok: true, ratio });
  });

  it.each([
    ['', /Enter a pre-tax cost of debt/],
    ['   ', /Enter a pre-tax cost of debt/],
    ['%', /Enter a pre-tax cost of debt/],
  ])('rejects empty input %j — never coerced to 0', (text, message) => {
    const result = parseCostOfDebtPercentInput(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });

  it.each(['abc', '4.5.1', '1e2', '4,5', 'NaN', 'Infinity', '4 5'])(
    'rejects non-numeric input %j',
    (text) => {
      const result = parseCostOfDebtPercentInput(text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/Enter a number/);
    },
  );

  it('rejects a negative rate', () => {
    const result = parseCostOfDebtPercentInput('-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/negative/);
  });

  it('rejects a rate above 100% — same 0–1 bound the saved override already enforces', () => {
    const result = parseCostOfDebtPercentInput('100.01');
    expect(result).toEqual({ ok: false, error: 'Enter a rate between 0% and 100%.' });
  });
});

describe('validateCostOfDebtSource', () => {
  it('trims and returns the source', () => {
    expect(validateCostOfDebtSource('  FY2025 10-K debt footnote  ', { required: true })).toEqual({
      ok: true,
      source: 'FY2025 10-K debt footnote',
    });
  });

  it.each([undefined, null, '', '   '])(
    'treats %j as "no source": an error when required, null (never a default) when optional',
    (value) => {
      expect(validateCostOfDebtSource(value, { required: true }).ok).toBe(false);
      expect(validateCostOfDebtSource(value, { required: false })).toEqual({
        ok: true,
        source: null,
      });
    },
  );

  it('rejects a non-string source', () => {
    expect(validateCostOfDebtSource(42, { required: false }).ok).toBe(false);
    expect(validateCostOfDebtSource({ a: 1 }, { required: false }).ok).toBe(false);
  });

  it('rejects a source longer than the maximum, accepts one exactly at it', () => {
    expect(
      validateCostOfDebtSource('x'.repeat(MAX_COST_OF_DEBT_SOURCE_LENGTH + 1), { required: false })
        .ok,
    ).toBe(false);
    expect(
      validateCostOfDebtSource('x'.repeat(MAX_COST_OF_DEBT_SOURCE_LENGTH), { required: false }).ok,
    ).toBe(true);
  });
});

describe('validateCostOfDebtAssumptionDraft', () => {
  it('a valid rate and source yields the ratio and trimmed source', () => {
    expect(
      validateCostOfDebtAssumptionDraft('4.5', ' Annual report, debt note ', {
        requireSource: true,
      }),
    ).toEqual({
      ok: true,
      ratio: 0.045,
      source: 'Annual report, debt note',
    });
  });

  it('an empty submission fails on both fields, so nothing can be saved by accident', () => {
    const result = validateCostOfDebtAssumptionDraft('', '', { requireSource: true });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.percent).toBeDefined();
      expect(result.errors.source).toBeDefined();
    }
  });

  it('an invalid rate fails only the rate field', () => {
    const result = validateCostOfDebtAssumptionDraft('abc', 'A source', { requireSource: true });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.percent).toBeDefined();
      expect(result.errors.source).toBeUndefined();
    }
  });

  it('a valid rate with no source fails only when a source is required', () => {
    expect(validateCostOfDebtAssumptionDraft('4.5', '', { requireSource: true }).ok).toBe(false);
    expect(validateCostOfDebtAssumptionDraft('4.5', '', { requireSource: false })).toEqual({
      ok: true,
      ratio: 0.045,
      source: null,
    });
  });
});

// The AAPL condition: real debt, interest expense not broken out.
const assumptions: WaccAssumptions = {
  riskFreeRate: 0.04,
  equityRiskPremium: 0.055,
  beta: 1.2,
  betaSource: 'estimate',
  costOfDebtMethod: 'historical',
  costOfDebtUser: 0,
};
const withDebtNoInterest: DcfMarketData = {
  currentSharePrice: 150,
  marketCapitalization: 800,
  totalDebt: 200,
  cash: 50,
  dilutedSharesOutstanding: 10,
  beta: 1.2,
  interestExpense: null,
};

function issuesFor(marketData: DcfMarketData, waccAssumptions: WaccAssumptions) {
  const wacc = buildWaccResult(waccAssumptions, marketData, 0.25);
  const dcfAssumptions = { ...buildDefaultAssumptions(marketData), wacc: waccAssumptions };
  return { wacc, issues: validateDcfInputs([], marketData, dcfAssumptions, wacc.wacc.value, wacc) };
}

describe('needsCostOfDebtAssumption', () => {
  it('is true for a company with debt whose interest expense is not broken out — the analyst-input state', () => {
    const { wacc, issues } = issuesFor(withDebtNoInterest, assumptions);
    expect(wacc.wacc.value).toBeNull(); // WACC/DCF stay incomplete without an assumption
    expect(needsCostOfDebtAssumption(issues)).toBe(true);
  });

  it('is false once an analyst assumption completes WACC', () => {
    const { wacc, issues } = issuesFor(withDebtNoInterest, {
      ...assumptions,
      costOfDebtMethod: 'user',
      costOfDebtUser: 0.045,
    });
    expect(wacc.wacc.value).not.toBeNull();
    expect(needsCostOfDebtAssumption(issues)).toBe(false);
  });

  it('is false for a debt-free company (WACC resolves without any cost of debt)', () => {
    const { issues } = issuesFor({ ...withDebtNoInterest, totalDebt: 0 }, assumptions);
    expect(needsCostOfDebtAssumption(issues)).toBe(false);
  });

  it('is false for a different blocking WACC problem (missing market cap) — that is a data problem, not an analyst assumption', () => {
    const { issues } = issuesFor(
      { ...withDebtNoInterest, marketCapitalization: null },
      assumptions,
    );
    expect(needsCostOfDebtAssumption(issues)).toBe(false);
  });

  it('is false with no issues at all', () => {
    expect(needsCostOfDebtAssumption([])).toBe(false);
  });
});

describe('WACC math is unchanged by an analyst-supplied cost of debt', () => {
  it('a 4.5% assumption feeds the existing formula exactly: 80% x 10.6% + 20% x 4.5% x (1 - 25%) = 9.155%', () => {
    const result = buildWaccResult(
      { ...assumptions, costOfDebtMethod: 'user', costOfDebtUser: 0.045 },
      withDebtNoInterest,
      0.25,
    );

    // Hand calculation: 0.8 x 0.106 + 0.2 x 0.03375 = 0.0848 + 0.00675
    expect(result.wacc.value).toBeCloseTo(0.09155, 8);
    // ...and identical to calling the untouched primitives directly.
    const direct = computeWacc(
      computeCostOfEquity(0.04, 1.2, 0.055),
      computeAfterTaxCostOfDebt(0.045, 0.25),
      0.8,
      0.2,
    );
    expect(result.wacc.value).toBeCloseTo(direct as number, 12);
  });

  it('the assumption is tagged "user" (analyst-provided), never "actual" or "calculated"', () => {
    const result = buildWaccResult(
      { ...assumptions, costOfDebtMethod: 'user', costOfDebtUser: 0.045 },
      withDebtNoInterest,
      0.25,
    );
    expect(result.preTaxCostOfDebt.source).toBe('user');
    expect(result.totalDebt.source).toBe('actual');
    expect(result.costOfEquity.source).toBe('calculated');
  });

  it('with no assumption entered the model stays incomplete — Atlas supplies nothing', () => {
    const result = buildWaccResult(assumptions, withDebtNoInterest, 0.25);
    expect(result.preTaxCostOfDebt.value).toBeNull();
    expect(result.wacc.value).toBeNull();
  });
});

describe('describeCostOfDebtProvenance', () => {
  it('an analyst assumption saved with a source reads "Cost of debt: 4.50% — Analyst assumption" with the source shown', () => {
    expect(
      describeCostOfDebtProvenance({
        method: 'user',
        preTaxValue: 0.045,
        savedRate: 0.045,
        savedSource: 'FY2025 10-K debt footnote',
      }),
    ).toEqual({
      kind: 'analyst-assumption',
      headline: 'Cost of debt: 4.50% — Analyst assumption',
      sourceLine: 'Source: FY2025 10-K debt footnote',
    });
  });

  it('a saved assumption with no recorded source says so rather than implying one', () => {
    const view = describeCostOfDebtProvenance({
      method: 'user',
      preTaxValue: 0.045,
      savedRate: 0.045,
      savedSource: null,
    });
    expect(view.kind).toBe('analyst-assumption');
    expect(view.sourceLine).toBe('Source: not recorded');
  });

  it('an unsaved value being explored is still an analyst assumption, but is not attributed the saved source', () => {
    const view = describeCostOfDebtProvenance({
      method: 'user',
      preTaxValue: 0.06,
      savedRate: 0.045,
      savedSource: 'Some source',
    });
    expect(view.kind).toBe('analyst-assumption');
    expect(view.sourceLine).toBe('Not saved yet — no source recorded');
    expect(view.sourceLine).not.toMatch(/Some source/);
  });

  it('a value calculated from company-reported figures is labelled Calculated, not an analyst assumption', () => {
    const view = describeCostOfDebtProvenance({
      method: 'historical',
      preTaxValue: 0.05,
      savedRate: null,
      savedSource: null,
    });
    expect(view.kind).toBe('calculated');
    expect(view.headline).toBe('Cost of debt: 5.00% — Calculated');
    expect(view.headline).not.toMatch(/Analyst/);
  });

  it('no value and no assumption is "unavailable" — distinct from both', () => {
    const view = describeCostOfDebtProvenance({
      method: 'historical',
      preTaxValue: null,
      savedRate: null,
      savedSource: null,
    });
    expect(view).toEqual({
      kind: 'unavailable',
      headline: 'Cost of debt: unavailable',
      sourceLine: null,
    });
  });
});
