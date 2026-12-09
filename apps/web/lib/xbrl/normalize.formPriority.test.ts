import { describe, expect, it } from 'vitest';
import { isPeriodicReportForm, normalizeCompanyFacts } from './normalize';
import { appleShapedFacts } from './__fixtures__/appleShaped';
import type { SecCompanyFacts, SecXbrlFact } from '@/lib/providers/secEdgar';

/** Adds a later-filed proxy-statement (DEF 14A) copy of FY2022 net income
 * with a different value, the way pay-versus-performance tables re-tag it. */
function withProxyFact(val: number): SecCompanyFacts {
  const facts = structuredClone(appleShapedFacts);
  const usd = facts.facts['us-gaap']!.NetIncomeLoss!.units.USD!;
  const proxy: SecXbrlFact = {
    start: '2021-09-26',
    end: '2022-09-24',
    val,
    accn: 'PROXY-23-01',
    form: 'DEF 14A',
    filed: '2024-01-15',
  };
  usd.push(proxy);
  return facts;
}

describe('normalizeCompanyFacts: periodic reports outrank other forms', () => {
  it('keeps the 10-K value when a later proxy statement re-tags the same fact', () => {
    const fy2022 = normalizeCompanyFacts(withProxyFact(24_000_000_000)).find(
      (p) => p.periodType === 'annual' && p.fiscalYear === 2022,
    )!;
    expect(fy2022.incomeStatement.netIncome).toBe(25_000_000_000);
    expect(fy2022.sources.netIncome?.filing.form).toBe('10-K');
    expect(fy2022.filingType).toBe('10-K');
  });

  it('still uses a non-periodic form when it is the only source of a fact', () => {
    const facts = structuredClone(appleShapedFacts);
    const usd = facts.facts['us-gaap']!.NetIncomeLoss!.units.USD!;
    for (const f of usd) f.form = 'DEF 14A';
    const fy2022 = normalizeCompanyFacts(facts).find(
      (p) => p.periodType === 'annual' && p.fiscalYear === 2022,
    )!;
    expect(fy2022.incomeStatement.netIncome).toBe(25_000_000_000);
    expect(fy2022.sources.netIncome?.filing.form).toBe('DEF 14A');
  });

  it('classifies forms', () => {
    expect(isPeriodicReportForm('10-K')).toBe(true);
    expect(isPeriodicReportForm('10-q/a')).toBe(true);
    expect(isPeriodicReportForm('20-F')).toBe(true);
    expect(isPeriodicReportForm('DEF 14A')).toBe(false);
    expect(isPeriodicReportForm('8-K')).toBe(false);
    expect(isPeriodicReportForm(null)).toBe(false);
  });
});
