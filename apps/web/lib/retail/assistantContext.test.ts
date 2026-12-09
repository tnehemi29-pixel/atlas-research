import { describe, expect, it } from 'vitest';
import { buildDefaultAssumptions } from '@/lib/valuation/engine';
import { buildMarketData } from '@/lib/valuation/marketData';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { makeAnnualHistory, makeOverview } from '@/lib/testing/financialFixtures';
import { buildRetailMetrics, deriveRetailRisks } from './insights';
import { runRetailScenarios } from './scenarios';
import type { RetailCompanyData } from './companyData';
import { buildRetailAssistantContext, validSourceIds } from './assistantContext';

function data(overrides: Partial<ReturnType<typeof makeOverview>> = {}): RetailCompanyData {
  const periods = makeAnnualHistory();
  const overview = { ...makeOverview('CTX'), ...overrides };
  const marketData = buildMarketData(overview, periods);
  return {
    overview,
    quoteMissing: overview.price === null,
    financials: { ticker: 'CTX', periodType: 'annual', periods, stale: false, dataAsOf: null },
    historicals: deriveHistoricalYears(periods),
    marketData,
    assumptions: buildDefaultAssumptions(marketData),
    costOfDebtScope: null,
    fitIssues: [],
    metrics: buildRetailMetrics(periods),
    risks: deriveRetailRisks({ periods, stale: false }),
  };
}

describe('buildRetailAssistantContext', () => {
  it('gives every source a unique id', () => {
    const ctx = buildRetailAssistantContext(data());
    expect(validSourceIds(ctx).size).toBe(ctx.sources.length);
  });

  it('copies the base-case value from the shared engine, not a new calculation', () => {
    const d = data();
    const ctx = buildRetailAssistantContext(d);
    const base = runRetailScenarios(d).base.impliedSharePrice!;
    expect(ctx.sources.find((s) => s.id === 'val:base')?.value).toBe(`$${base.toFixed(2)}`);
  });

  it('includes filing lines, metrics, implied assumptions and risk checks', () => {
    const ids = [...validSourceIds(buildRetailAssistantContext(data()))];
    expect(ids.some((id) => /^fin:FY\d{4}:revenue$/.test(id))).toBe(true);
    expect(ids).toContain('metric:revenue');
    expect(ids).toContain('wyhtb:revenueGrowth');
    expect(ids.some((id) => id.startsWith('risk:'))).toBe(true);
  });

  it('states what is missing instead of inventing a price', () => {
    const ctx = buildRetailAssistantContext(data({ price: null, marketCap: null }));
    expect(ctx.sources.find((s) => s.id === 'company:price')).toBeUndefined();
    expect(ctx.gaps.join(' ')).toMatch(/No current share price/);
    expect(ctx.gaps.join(' ')).toMatch(/What You Have to Believe is unavailable/);
  });
});
