import type { SecCompanyFacts, SecXbrlFact } from '@/lib/providers/secEdgar';

/**
 * Compact builder for structurally realistic SEC company-facts payloads.
 * Each period lists its duration facts (income/cash flow) and instant facts
 * (balance sheet) by us-gaap tag. All amounts in fixtures built with this
 * are made-up round numbers, not any real company's figures.
 */
export interface FixturePeriod {
  start: string;
  end: string;
  form?: string;
  filed: string;
  accn?: string;
  duration?: Record<string, number>;
  instant?: Record<string, number>;
}

export function buildFacts(entityName: string, periods: FixturePeriod[]): SecCompanyFacts {
  const usGaap: Record<string, { units: { USD: SecXbrlFact[] } }> = {};
  const push = (tag: string, fact: SecXbrlFact) => {
    (usGaap[tag] ??= { units: { USD: [] } }).units.USD.push(fact);
  };
  for (const p of periods) {
    const meta = { accn: p.accn ?? `FIX-${p.end}`, form: p.form ?? '10-K', filed: p.filed };
    for (const [tag, val] of Object.entries(p.duration ?? {}))
      push(tag, { start: p.start, end: p.end, val, ...meta });
    for (const [tag, val] of Object.entries(p.instant ?? {}))
      push(tag, { end: p.end, val, ...meta });
  }
  return { cik: 99, entityName, facts: { 'us-gaap': usGaap } };
}
