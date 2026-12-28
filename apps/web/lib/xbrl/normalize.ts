import type { SecCompanyFacts, SecXbrlConcept, SecXbrlFact } from '@/lib/providers/secEdgar';
import { calculateFreeCashFlow } from '@/lib/analytics/ratios';
import { deriveCashTotal, deriveDebt, deriveInterestExpense, deriveRevenue } from './derive';
import {
  buildPeriodCalendar,
  classifyDuration,
  findPeriodByEndDate,
  isQuarterlyReportForm,
  periodKeyOf,
} from './periods';
import {
  ALL_CONCEPT_FIELDS,
  BALANCE_SHEET_FIELDS,
  CASH_FLOW_FIELDS,
  INCOME_STATEMENT_FIELDS,
} from './conceptMap';
import {
  readField,
  type ConceptFieldDef,
  type ExtractedValue,
  type NormalizedPeriod,
  type PeriodKey,
  type StatementType,
} from './types';

/**
 * The normalization engine: raw SEC XBRL company facts -> a standardized,
 * provider-agnostic period list. This is the only place that reconciles
 * "many possible XBRL tags" and "many possible filings per period" into one
 * answer per (standardized field, fiscal period) pair. Nothing downstream of
 * this module ever sees an XBRL tag name.
 */

function matchPeriodForFact(
  fact: SecXbrlFact,
  calendar: PeriodKey[],
  statementType: StatementType,
): PeriodKey | undefined {
  if (statementType === 'balance') {
    return findPeriodByEndDate(calendar, fact.end);
  }

  if (!fact.start) return undefined;
  const kind = classifyDuration(fact.start, fact.end);
  if (!kind) return undefined;
  // Quarterly reports carry no full-year results. What looks like one is a
  // trailing-twelve-month figure (Amazon) or a quarter with the wrong dates
  // (Comfort Systems), and it would replace the 10-K's number.
  if (kind === 'ANNUAL' && isQuarterlyReportForm(fact.form)) return undefined;

  return findPeriodByEndDate(calendar, fact.end, kind === 'ANNUAL' ? 'annual' : 'quarterly');
}

/** Forms whose XBRL facts are the company's financial statements. Other
 * forms re-tag some of the same numbers (a DEF 14A proxy reports net income
 * in its pay-versus-performance table, an 8-K can attach a press release),
 * and those should never displace the annual or quarterly report as the
 * source of a period. */
const PERIODIC_REPORT_FORMS = new Set([
  '10-K',
  '10-K/A',
  '10-Q',
  '10-Q/A',
  '20-F',
  '20-F/A',
  '40-F',
  '40-F/A',
  '10-KT',
  '10-KT/A',
]);

export function isPeriodicReportForm(form: string | null | undefined): boolean {
  return form ? PERIODIC_REPORT_FORMS.has(form.toUpperCase()) : false;
}

/** True when `candidate` should replace `existing` as the fact for a period:
 * a periodic report beats any other form; within the same class, the later
 * filing wins (restatements and amendments supersede the original). */
function supersedes(candidate: SecXbrlFact, existing: SecXbrlFact): boolean {
  const c = isPeriodicReportForm(candidate.form);
  const e = isPeriodicReportForm(existing.form);
  if (c !== e) return c;
  return candidate.filed > existing.filed;
}

/**
 * Resolves one standardized field across its candidate tags. Within a tag,
 * facts from periodic reports win over other forms, and among those the
 * latest-filed fact per period wins (restatements/10-K-A amendments
 * supersede the original). Across tags, a higher-priority tag's coverage is
 * never overridden by a lower-priority one — a lower-priority tag only fills
 * periods the higher-priority tag has no data for at all.
 */
function extractField(
  gaap: Record<string, SecXbrlConcept>,
  fieldDef: ConceptFieldDef,
  calendar: PeriodKey[],
): Map<string, ExtractedValue> {
  const result = new Map<string, ExtractedValue>();

  for (const tag of fieldDef.candidates) {
    const concept = gaap[tag];
    if (!concept) continue;
    const facts = concept.units[fieldDef.unit] ?? [];

    const bestForTag = new Map<string, SecXbrlFact>();
    for (const fact of facts) {
      const period = matchPeriodForFact(fact, calendar, fieldDef.statementType);
      if (!period) continue;

      const key = periodKeyOf(period);
      const existing = bestForTag.get(key);
      if (!existing || supersedes(fact, existing)) {
        bestForTag.set(key, fact);
      }
    }

    for (const [key, fact] of bestForTag) {
      if (result.has(key)) continue;
      result.set(key, {
        value: fact.val,
        tag,
        filing: { form: fact.form, filed: fact.filed, accn: fact.accn },
      });
    }
  }

  return result;
}

const STATEMENT_BUCKET: Record<StatementType, 'incomeStatement' | 'balanceSheet' | 'cashFlow'> = {
  income: 'incomeStatement',
  balance: 'balanceSheet',
  cashflow: 'cashFlow',
};

export function normalizeCompanyFacts(secFacts: SecCompanyFacts): NormalizedPeriod[] {
  const gaap = secFacts.facts['us-gaap'];
  if (!gaap) return [];

  const calendar = buildPeriodCalendar(gaap);
  const periods = new Map<string, NormalizedPeriod>();
  for (const period of calendar) {
    periods.set(periodKeyOf(period), {
      ...period,
      filingType: null,
      filingDate: null,
      accessionNumber: null,
      incomeStatement: {},
      balanceSheet: {},
      cashFlow: {},
      sources: {},
    });
  }

  for (const fieldDef of ALL_CONCEPT_FIELDS) {
    const extracted = extractField(gaap, fieldDef, calendar);

    for (const [key, extractedValue] of extracted) {
      const period = periods.get(key);
      if (!period) continue;

      const bucket = STATEMENT_BUCKET[fieldDef.statementType];
      period[bucket][fieldDef.field] = extractedValue.value;
      period.sources[fieldDef.field] = extractedValue;

      // The period's representative filing = the freshest periodic report
      // touching it (any form only when no periodic report does).
      const current = { form: period.filingType ?? '', filed: period.filingDate ?? '' };
      const incoming = extractedValue.filing;
      const incomingPeriodic = isPeriodicReportForm(incoming.form);
      const currentPeriodic = isPeriodicReportForm(current.form);
      if (
        !period.filingDate ||
        (incomingPeriodic && !currentPeriodic) ||
        (incomingPeriodic === currentPeriodic && incoming.filed > current.filed)
      ) {
        period.filingType = extractedValue.filing.form;
        period.filingDate = extractedValue.filing.filed;
        period.accessionNumber = extractedValue.filing.accn;
      }
    }
  }

  // Every field is explicitly null (not undefined) when unmapped, so callers
  // never have to distinguish "not fetched yet" from "genuinely unavailable."
  for (const period of periods.values()) {
    for (const fieldDef of INCOME_STATEMENT_FIELDS) {
      if (!(fieldDef.field in period.incomeStatement))
        period.incomeStatement[fieldDef.field] = null;
    }
    for (const fieldDef of BALANCE_SHEET_FIELDS) {
      if (!(fieldDef.field in period.balanceSheet)) period.balanceSheet[fieldDef.field] = null;
    }
    for (const fieldDef of CASH_FLOW_FIELDS) {
      if (!(fieldDef.field in period.cashFlow)) period.cashFlow[fieldDef.field] = null;
    }
  }

  for (const period of periods.values()) {
    deriveRevenue(period, Number(secFacts.cik));
    deriveInterestExpense(period);
    deriveDebt(period);
    deriveCashTotal(period);
  }

  // Free cash flow is derived (OCF - capex), never a raw XBRL concept — see
  // lib/analytics/ratios.ts's calculateFreeCashFlow for the one formula
  // every FCF figure in the app traces back to.
  for (const period of periods.values()) {
    period.cashFlow.freeCashFlow = calculateFreeCashFlow(
      readField(period.cashFlow, 'operatingCashFlow'),
      readField(period.cashFlow, 'capex'),
    );
  }

  // Lease totals: when the filer tags only current and noncurrent parts, the
  // total is their sum. Both parts are required; one part alone stays null
  // rather than understating the liability.
  for (const period of periods.values()) {
    deriveLeaseTotal(period, 'operatingLeaseLiabilities', 'operatingLeaseLiability');
    deriveLeaseTotal(period, 'financeLeaseLiabilities', 'financeLeaseLiability');
  }

  return [...periods.values()].sort((a, b) => b.periodEnd.getTime() - a.periodEnd.getTime());
}

function deriveLeaseTotal(period: NormalizedPeriod, totalField: string, componentPrefix: string) {
  if (readField(period.balanceSheet, totalField) !== null) return;
  const current = readField(period.balanceSheet, `${componentPrefix}Current`);
  const noncurrent = readField(period.balanceSheet, `${componentPrefix}Noncurrent`);
  if (current === null || noncurrent === null) return;
  period.balanceSheet[totalField] = current + noncurrent;
}
