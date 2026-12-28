import { describe, expect, it } from 'vitest';
import type { SecCompanyFacts } from '@/lib/providers/secEdgar';
import { normalizeCompanyFacts } from './normalize';

const filing = { fy: 2025, fp: 'FY', form: '10-K', filed: '2026-02-10', accn: 'a-1' };
const flow = (val: number) => ({
  units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val, ...filing }] },
});
const balance = (val: number) => ({ units: { USD: [{ end: '2025-12-31', val, ...filing }] } });

function latest(gaap: Record<string, unknown>) {
  const facts = { cik: 1, entityName: 'T', facts: { 'us-gaap': gaap } };
  return normalizeCompanyFacts(facts as unknown as SecCompanyFacts)[0]!;
}

describe('tags real filers use in place of the common ones', () => {
  const common = { Assets: balance(100e9), NetIncomeLoss: flow(17e9) };

  it('reads interest expense from the nonoperating tag (Alphabet, NVIDIA, Tesla)', () => {
    const period = latest({
      ...common,
      Revenues: flow(400e9),
      InterestExpenseNonoperating: flow(736e6),
    });
    expect(period.incomeStatement.interestExpense).toBe(736e6);
  });

  it('prefers the plain interest expense tag when both exist', () => {
    const period = latest({
      ...common,
      Revenues: flow(4e9),
      InterestExpense: flow(1e6),
      InterestExpenseNonoperating: flow(2e6),
    });
    expect(period.incomeStatement.interestExpense).toBe(1e6);
  });

  it("reads a broker's revenue net of interest expense (Morgan Stanley)", () => {
    const period = latest({ ...common, RevenuesNetOfInterestExpense: flow(70_645e6) });
    expect(period.incomeStatement.revenue).toBe(70_645e6);
  });

  it('keeps the figures the reconciliation checks need as sourced facts', () => {
    const period = latest({
      ...common,
      Revenues: flow(1e9),
      CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents: balance(39_100e6),
      EffectOfExchangeRateOnCashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents:
        flow(235e6),
    });
    expect(period.sources.cashIncludingRestricted?.value).toBe(39_100e6);
    expect(period.sources.exchangeRateEffectOnCash?.value).toBe(235e6);
  });
});
