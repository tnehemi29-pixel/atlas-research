import {
  Prisma,
  type DataQualityDimension,
  type FreshnessStatus,
  type IntegrityDatasetType,
} from '@prisma/client';
import { db } from '@/lib/db';
import {
  classifyDatasetFreshness,
  ANNUAL_ONLY_REFRESH_FREQUENCY_DAYS,
} from '@/lib/integrity/freshness';
import { runFinancialReconciliation } from '@/lib/integrity/financialReconciliation';
import { checkMarketCapReconciliation } from '@/lib/integrity/marketDataValidation';
import { isFund } from '@/lib/comps/funds';
import { isFinancialCompany } from '@/lib/valuation/sectorFit';

/**
 * Milestone 14 spec sections 2-3, 5-8 — the data-quality layer: freshness,
 * completeness, and reconciliation checks run directly against Milestone
 * 1-3's own stored data (Company, FinancialPeriod + statements, SecFiling,
 * EarningsCall). Every check is append-only-persisted as a DataQualityCheck
 * row (spec: never collapse into one unexplained score) — this service
 * never mutates a financial statement, and a missing figure is always
 * reported as "Data unavailable," never filled with an estimate.
 */

/** The share count on file is an average over the year, so ordinary buybacks
 * put it a few percent away from the count behind today's market cap. */
const MARKET_CAP_TOLERANCE_PERCENT = 0.05;

export interface DataQualityCheckOutcome {
  datasetType: IntegrityDatasetType;
  dimension: DataQualityDimension;
  passed: boolean;
  freshnessStatus?: FreshnessStatus;
  detail: string;
  metadata?: Record<string, unknown>;
}

function debtOf(
  balanceSheet: { shortTermDebt: number | null; longTermDebt: number | null } | null,
): number | null {
  if (!balanceSheet) return null;
  if (balanceSheet.shortTermDebt === null && balanceSheet.longTermDebt === null) return null;
  return (balanceSheet.shortTermDebt ?? 0) + (balanceSheet.longTermDebt ?? 0);
}

async function loadCompanyOrThrow(companyId: string) {
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error(`Company ${companyId} not found.`);
  return company;
}

async function loadRecentAnnualPeriods(companyId: string) {
  return db.financialPeriod.findMany({
    where: { companyId, periodType: 'ANNUAL' },
    orderBy: { fiscalYear: 'desc' },
    take: 2,
    include: { incomeStatement: true, balanceSheet: true, cashFlowStatement: true },
  });
}

/** Stamps a stable `checkName` into an outcome's metadata so
 * getLatestDataQualityChecks can dedupe by "which check is this" rather than
 * by its free-text detail, which legitimately changes every run (the exact
 * numbers move even when the same check keeps being run). */
function withCheckName(
  outcome: DataQualityCheckOutcome,
  checkName: string,
): DataQualityCheckOutcome {
  return {
    ...outcome,
    metadata: { ...outcome.metadata, checkName: outcome.metadata?.checkName ?? checkName },
  };
}

function checkFreshness(
  datasetType: IntegrityDatasetType,
  timestamp: Date | null,
  refreshFrequencyDays?: number,
): DataQualityCheckOutcome {
  const freshnessStatus = classifyDatasetFreshness(
    datasetType,
    timestamp,
    undefined,
    refreshFrequencyDays,
  );
  const passed = freshnessStatus === 'CURRENT' || freshnessStatus === 'AGING';
  return {
    datasetType,
    dimension: 'FRESHNESS',
    passed,
    freshnessStatus,
    detail:
      freshnessStatus === 'UNKNOWN'
        ? `${datasetType}: freshness unknown — no timestamp is recorded.`
        : `${datasetType} is ${freshnessStatus.toLowerCase()} (last known as of ${timestamp?.toISOString() ?? 'unknown'}).`,
  };
}

/** Many foreign companies stopped filing in US accounting format years ago, or
 * report in another currency. Either way there is nothing current to check. */
const MAX_ANNUAL_PERIOD_AGE_DAYS = 640;

export function unreadableStatements(period: {
  fiscalYear: number;
  periodEnd: Date;
  incomeStatement: { revenue: number | null } | null;
  balanceSheet: { cashAndEquivalents: number | null } | null;
}): string | null {
  const ageDays = (Date.now() - period.periodEnd.getTime()) / 86_400_000;
  if (ageDays > MAX_ANNUAL_PERIOD_AGE_DAYS)
    return `The newest annual statements Atlas can read are from FY${period.fiscalYear}. Later ones may use international accounting rules, which Atlas does not support yet.`;
  if (
    (period.incomeStatement?.revenue ?? null) === null &&
    (period.balanceSheet?.cashAndEquivalents ?? null) === null
  )
    return `No US dollar figures were found for FY${period.fiscalYear}. The company may report in another currency, which Atlas does not support yet.`;
  return null;
}

function checkFinancialStatementCompleteness(
  period: {
    fiscalYear: number;
    periodEnd: Date;
    incomeStatement: {
      revenue: number | null;
      interestExpense: number | null;
      operatingIncome: number | null;
      dilutedSharesOutstanding: number | null;
    } | null;
    balanceSheet: {
      longTermDebt: number | null;
      shortTermDebt: number | null;
      cashAndEquivalents: number | null;
    } | null;
    cashFlowStatement: { freeCashFlow: number | null } | null;
  } | null,
  kind: { fund: boolean; financial: boolean },
): DataQualityCheckOutcome {
  if (!period) {
    return {
      datasetType: 'FINANCIAL_STATEMENTS',
      dimension: 'COMPLETENESS',
      passed: false,
      detail: kind.fund
        ? 'This is a fund, so there are no company financial statements to check.'
        : 'Data unavailable — no financial period is on record for this company.',
      metadata: kind.fund ? { fund: true } : undefined,
    };
  }

  const unreadable = unreadableStatements(period);
  if (unreadable)
    return {
      datasetType: 'FINANCIAL_STATEMENTS',
      dimension: 'COMPLETENESS',
      passed: false,
      detail: unreadable,
      metadata: { fiscalYear: period.fiscalYear },
    };

  const missing: string[] = [];
  if (period.incomeStatement?.revenue === null || period.incomeStatement?.revenue === undefined)
    missing.push('revenue');
  // Banks and insurers don't report these three; their absence is normal.
  if (
    !kind.financial &&
    (period.incomeStatement?.operatingIncome === null ||
      period.incomeStatement?.operatingIncome === undefined)
  )
    missing.push('operating income');
  if (
    !kind.financial &&
    (period.cashFlowStatement?.freeCashFlow === null ||
      period.cashFlowStatement?.freeCashFlow === undefined)
  )
    missing.push('free cash flow');
  if (
    period.incomeStatement?.dilutedSharesOutstanding === null ||
    period.incomeStatement?.dilutedSharesOutstanding === undefined
  )
    missing.push('diluted shares outstanding');
  const debt = debtOf(period.balanceSheet);
  const interest = period.incomeStatement?.interestExpense ?? null;
  if (!kind.financial && debt === null) missing.push('total debt');
  // Interest worth over a quarter of the debt means most of the debt is
  // missing (Realty Income tags its bonds in a way no total covers).
  else if (!kind.financial && debt !== null && interest !== null && interest > debt * 0.25)
    missing.push('part of total debt');
  if (
    period.balanceSheet?.cashAndEquivalents === null ||
    period.balanceSheet?.cashAndEquivalents === undefined
  )
    missing.push('cash and equivalents');

  return {
    datasetType: 'FINANCIAL_STATEMENTS',
    dimension: 'COMPLETENESS',
    passed: missing.length === 0,
    detail:
      missing.length === 0
        ? `FY${period.fiscalYear} financial statements are complete.`
        : `Data unavailable for FY${period.fiscalYear}: ${missing.join(', ')}.`,
    metadata: { fiscalYear: period.fiscalYear, missing },
  };
}

export async function runDataQualityChecks(companyId: string): Promise<DataQualityCheckOutcome[]> {
  const [company, periods, latestFiling, latestEarningsCall] = await Promise.all([
    loadCompanyOrThrow(companyId),
    loadRecentAnnualPeriods(companyId),
    db.secFiling.findFirst({ where: { companyId }, orderBy: { filingDate: 'desc' } }),
    db.earningsCall.findFirst({
      where: { companyId },
      orderBy: [{ callDate: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);

  const [latest, prior] = periods;
  const latestReport = await db.financialPeriod.findFirst({
    where: { companyId, filingDate: { not: null } },
    orderBy: { filingDate: 'desc' },
    select: { filingDate: true },
  });
  const facts = await db.rawFinancialFact.findMany({
    where: { periodId: { in: periods.map((p) => p.id) } },
    select: { periodId: true, standardizedField: true, value: true },
  });
  const fact = (periodId: string | undefined, field: string): number | null =>
    facts.find((f) => f.periodId === periodId && f.standardizedField === field)?.value ?? null;
  const kind = {
    fund: isFund(company),
    financial: isFinancialCompany(
      company,
      latest?.balanceSheet && latest.incomeStatement
        ? { ...latest.balanceSheet, ...latest.incomeStatement }
        : null,
    ),
  };
  const outcomes: DataQualityCheckOutcome[] = [];

  // Freshness (spec section 3).
  outcomes.push(withCheckName(checkFreshness('MARKET_DATA', company.quoteUpdatedAt), 'freshness'));
  const reportFrequency = /^(20|40)-F/i.test(latest?.filingType ?? '')
    ? ANNUAL_ONLY_REFRESH_FREQUENCY_DAYS
    : undefined;
  // Without a period, the completeness check below already says so.
  if (latest)
    outcomes.push(
      withCheckName(
        checkFreshness('FINANCIAL_STATEMENTS', latest.filingDate, reportFrequency),
        'freshness',
      ),
    );
  // The filing list loads when its tab is opened, but the statements come from
  // SEC reports too and carry their filing dates.
  const filingDates = [latestFiling?.filingDate, latestReport?.filingDate].filter(
    (d): d is Date => d instanceof Date,
  );
  outcomes.push(
    withCheckName(
      checkFreshness(
        'SEC_FILINGS',
        filingDates.length > 0 ? new Date(Math.max(...filingDates.map((d) => d.getTime()))) : null,
        reportFrequency,
      ),
      'freshness',
    ),
  );
  outcomes.push(
    withCheckName(
      checkFreshness(
        'EARNINGS',
        latestEarningsCall?.callDate ?? latestEarningsCall?.createdAt ?? null,
      ),
      'freshness',
    ),
  );

  // Completeness (spec section 5).
  outcomes.push(
    withCheckName(checkFinancialStatementCompleteness(latest ?? null, kind), 'completeness'),
  );

  // Financial-statement reconciliation (spec section 6, calculation integrity).
  if (latest) {
    const reconciliation = runFinancialReconciliation({
      revenue: latest.incomeStatement?.revenue ?? null,
      costOfRevenue: latest.incomeStatement?.costOfRevenue ?? null,
      grossProfit: latest.incomeStatement?.grossProfit ?? null,
      operatingExpenses: latest.incomeStatement?.operatingExpenses ?? null,
      operatingIncome: latest.incomeStatement?.operatingIncome ?? null,
      totalAssets: latest.balanceSheet?.totalAssets ?? null,
      totalLiabilities: latest.balanceSheet?.totalLiabilities ?? null,
      stockholdersEquity: latest.balanceSheet?.stockholdersEquity ?? null,
      operatingCashFlow: latest.cashFlowStatement?.operatingCashFlow ?? null,
      capex: latest.cashFlowStatement?.capex ?? null,
      freeCashFlow: latest.cashFlowStatement?.freeCashFlow ?? null,
      investingCashFlow: latest.cashFlowStatement?.investingCashFlow ?? null,
      financingCashFlow: latest.cashFlowStatement?.financingCashFlow ?? null,
      cashAndEquivalents: latest.balanceSheet?.cashAndEquivalents ?? null,
      priorPeriodCashAndEquivalents: prior?.balanceSheet?.cashAndEquivalents ?? null,
      noncontrollingInterest: latest.balanceSheet?.noncontrollingInterest ?? null,
      totalEquityIncludingNoncontrolling: fact(latest.id, 'totalEquityIncludingNoncontrolling'),
      temporaryEquity: fact(latest.id, 'temporaryEquity'),
      currentPeriodCashIncludingRestricted: fact(latest.id, 'cashIncludingRestricted'),
      priorPeriodCashIncludingRestricted: fact(prior?.id, 'cashIncludingRestricted'),
      exchangeRateEffect: fact(latest.id, 'exchangeRateEffectOnCash'),
      discontinuedCashFlow: fact(latest.id, 'discontinuedCashFlow'),
    });
    for (const check of reconciliation) {
      if (!check.checkable) continue; // missing-data is already reflected by the completeness check above
      outcomes.push({
        datasetType: 'FINANCIAL_STATEMENTS',
        dimension: 'CALCULATION_INTEGRITY',
        passed: check.passed,
        detail: check.detail,
        metadata: {
          checkName: check.check,
          actual: check.actual,
          expected: check.expected,
          differenceAbsolute: check.differenceAbsolute,
          tolerancePercent: check.tolerancePercent,
        },
      });
    }
  }

  // Market data validation (spec section 8). Market cap is Price × Shares
  // Outstanding — basic shares, not diluted. Diluted shares outstanding is
  // an EPS denominator (it adds back the dilutive effect of options/RSUs on
  // top of the actual outstanding count), so comparing it against a
  // provider's real market cap systematically overstates "expected" by the
  // company's dilution — a real, individually-correct number on both sides,
  // just the wrong one for this comparison. Basic shares outstanding is the
  // actual share count and the correct basis for this check.
  const marketCapSharesOutstanding = latest?.incomeStatement?.basicSharesOutstanding ?? null;
  const marketCapCheck = checkMarketCapReconciliation(
    {
      sharePrice: company.price,
      sharesOutstanding: marketCapSharesOutstanding,
      marketCap: company.marketCap,
      quoteUpdatedAt: company.quoteUpdatedAt,
      filingDate: latest?.filingDate ?? null,
    },
    MARKET_CAP_TOLERANCE_PERCENT,
  );
  if (marketCapCheck.checkable) {
    // Diagnostic-only fields for the still-unresolved basic/diluted
    // substitution investigation (never observed a runtime value at the
    // moment of calculation — see the investigation history for why).
    // Purely additive to the metadata object already persisted for this
    // check; does not participate in `checkMarketCapReconciliation`'s
    // inputs or in `expected`/`actual` above in any way, and is wrapped so
    // a failure here can never prevent the real check from persisting.
    // Remove once the anomaly either recurs (giving a definitive answer)
    // or enough time passes with no recurrence to conclude it's resolved.
    let diagnostics: Record<string, unknown> = {};
    try {
      diagnostics = {
        diagPeriodId: latest?.id ?? null,
        diagFiscalYear: latest?.fiscalYear ?? null,
        diagBasicSharesOutstanding: latest?.incomeStatement?.basicSharesOutstanding ?? null,
        diagDilutedSharesOutstanding: latest?.incomeStatement?.dilutedSharesOutstanding ?? null,
        diagSelectedSharesOutstanding: marketCapSharesOutstanding,
      };
    } catch {
      diagnostics = {};
    }
    outcomes.push({
      datasetType: 'MARKET_DATA',
      dimension: 'CALCULATION_INTEGRITY',
      passed: marketCapCheck.passed,
      detail: marketCapCheck.detail,
      metadata: {
        checkName: marketCapCheck.check,
        actual: marketCapCheck.actual,
        expected: marketCapCheck.expected,
        ...diagnostics,
      },
    });
  }

  await db.dataQualityCheck.createMany({
    data: outcomes.map((o) => ({
      companyId,
      datasetType: o.datasetType,
      dimension: o.dimension,
      passed: o.passed,
      freshnessStatus: o.freshnessStatus ?? null,
      detail: o.detail,
      metadata: (o.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
    })),
  });

  return outcomes;
}

/** The most recent check for every (datasetType, dimension) pair this
 * company has ever had run — "current state" from an append-only log,
 * matching FinancialDataRefreshLog's own read pattern. */
export async function getLatestDataQualityChecks(
  companyId: string,
): Promise<DataQualityCheckOutcome[]> {
  const rows = await db.dataQualityCheck.findMany({
    where: { companyId },
    orderBy: { checkedAt: 'desc' },
  });
  const seen = new Set<string>();
  const latest: DataQualityCheckOutcome[] = [];
  for (const row of rows) {
    const metadata = row.metadata as Record<string, unknown> | null;
    const checkName = typeof metadata?.checkName === 'string' ? metadata.checkName : 'default';
    const key = `${row.datasetType}:${row.dimension}:${checkName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    latest.push({
      datasetType: row.datasetType,
      dimension: row.dimension,
      passed: row.passed,
      freshnessStatus: row.freshnessStatus ?? undefined,
      detail: row.detail,
      metadata: (row.metadata as Record<string, unknown> | null) ?? undefined,
    });
  }
  return latest;
}
