import type { CompanyOverview, FinancialPeriodData } from '@erp/types';
import type { ValidationIssue } from './types';

/**
 * Says when an unlevered free-cash-flow DCF is the wrong tool for a company,
 * so the page can warn instead of presenting a confident number.
 *
 * Detection uses the provider's sector/industry text first. When that is
 * missing (no market-data key configured), it falls back to the shape of the
 * filed statements: banks and insurers file unclassified balance sheets (no
 * current assets/liabilities) and usually no cost of revenue or operating
 * income line. The fallback can only say "looks like a financial company";
 * it never names a specific industry it can't see.
 *
 * Every result is a WARNING: the model still runs, the reader is told why
 * the output may mean little and what is normally used instead.
 */

export type DcfFitCategory =
  | 'bank'
  | 'insurer'
  | 'reit'
  | 'financialByStatementShape'
  | 'shortHistory'
  | 'oldStatements';

export interface DcfFitIssue extends ValidationIssue {
  category: DcfFitCategory;
}

const MIN_HISTORY_YEARS = 3;

function text(value: string | null | undefined): string {
  return (value ?? '').toLowerCase();
}

function classifyByProfile(
  overview: Pick<CompanyOverview, 'sector' | 'industry'>,
): 'bank' | 'insurer' | 'reit' | null {
  const industry = text(overview.industry);
  const sector = text(overview.sector);
  if (industry.includes('reit') || industry.includes('real estate investment trust')) return 'reit';
  if (industry.includes('insurance') || industry.includes('reinsurance')) return 'insurer';
  if (
    industry.includes('bank') ||
    industry.includes('savings') ||
    industry.includes('thrift') ||
    industry.includes('credit services') ||
    industry.includes('capital markets') ||
    industry.includes('mortgage finance')
  )
    return 'bank';
  if (sector === 'real estate' && industry.includes('trust')) return 'reit';
  return null;
}

function latestAnnual(periods: FinancialPeriodData[]): FinancialPeriodData | null {
  const annual = periods.filter((p) => p.periodType === 'annual');
  if (annual.length === 0) return null;
  return annual.reduce((a, b) => (b.fiscalYear > a.fiscalYear ? b : a));
}

function looksLikeFinancialCompany(period: {
  balanceSheet: Pick<
    FinancialPeriodData['balanceSheet'],
    'totalAssets' | 'totalCurrentAssets' | 'totalCurrentLiabilities'
  >;
  incomeStatement: Pick<
    FinancialPeriodData['incomeStatement'],
    'costOfRevenue' | 'operatingIncome'
  >;
}): boolean {
  const { balanceSheet, incomeStatement } = period;
  const unclassifiedBalanceSheet =
    balanceSheet.totalAssets !== null &&
    balanceSheet.totalCurrentAssets === null &&
    balanceSheet.totalCurrentLiabilities === null;
  const noOperatingLines =
    incomeStatement.costOfRevenue === null && incomeStatement.operatingIncome === null;
  return unclassifiedBalanceSheet && noOperatingLines;
}

/** Banks, brokers and insurers: they don't report operating income or capital
 * spending the way other companies do, and a DCF doesn't suit them. */
export function isFinancialCompany(
  overview: Pick<CompanyOverview, 'sector' | 'industry'>,
  statements: {
    totalAssets: number | null;
    totalCurrentAssets: number | null;
    totalCurrentLiabilities: number | null;
    costOfRevenue: number | null;
    operatingIncome: number | null;
  } | null,
): boolean {
  const byProfile = classifyByProfile(overview);
  if (byProfile) return byProfile !== 'reit';
  if (overview.sector || overview.industry || !statements) return false;
  return looksLikeFinancialCompany({
    balanceSheet: statements,
    incomeStatement: statements,
  });
}

const MESSAGES: Record<Exclude<DcfFitCategory, 'shortHistory' | 'oldStatements'>, string> = {
  bank:
    'This looks like a bank or lender. Debt is its raw material, not financing, so free cash ' +
    'flow to the firm and WACC say little about its value. Analysts usually use price-to-' +
    'tangible-book against return on equity, a dividend discount model, or excess returns.',
  insurer:
    'This looks like an insurer. Its cash flows depend on reserves and investment income that a ' +
    'free-cash-flow DCF does not model. Analysts usually use price-to-book against return on ' +
    'equity, or an embedded-value approach.',
  reit:
    'This looks like a REIT. Depreciation on property overstates the cost of keeping the ' +
    'business running, and REITs pay out most of their income. Analysts usually use price to ' +
    'funds from operations (FFO/AFFO) or net asset value.',
  financialByStatementShape:
    'The filed statements look like a financial company (no current assets or liabilities, no ' +
    'cost of revenue or operating income). A free-cash-flow DCF is usually not meaningful for ' +
    'banks and insurers; treat this output with caution.',
};

export function assessDcfFit(
  overview: Pick<CompanyOverview, 'sector' | 'industry'>,
  periods: FinancialPeriodData[],
): DcfFitIssue[] {
  const issues: DcfFitIssue[] = [];

  const byProfile = classifyByProfile(overview);
  const latest = latestAnnual(periods);
  const category: DcfFitCategory | null =
    byProfile ??
    (!overview.industry && !overview.sector && latest && looksLikeFinancialCompany(latest)
      ? 'financialByStatementShape'
      : null);

  if (category) {
    issues.push({
      severity: 'WARNING',
      field: 'methodology',
      category,
      message: MESSAGES[category as Exclude<DcfFitCategory, 'shortHistory' | 'oldStatements'>],
    });
  }

  const ageDays = latest ? (Date.now() - new Date(latest.periodEnd).getTime()) / 86_400_000 : 0;
  if (latest && ageDays > 640) {
    issues.push({
      severity: 'WARNING',
      field: 'historicals',
      category: 'oldStatements',
      message:
        `The newest annual figures Atlas can read are from ${latest.fiscalYear}. The company may ` +
        'have moved to international accounting rules since. Do not rely on this valuation.',
    });
  }

  const annualYears = new Set(
    periods
      .filter((p) => p.periodType === 'annual' && p.incomeStatement.revenue !== null)
      .map((p) => p.fiscalYear),
  ).size;
  if (annualYears > 0 && annualYears < MIN_HISTORY_YEARS) {
    issues.push({
      severity: 'WARNING',
      field: 'historicals',
      category: 'shortHistory',
      message:
        `Only ${annualYears} year${annualYears === 1 ? '' : 's'} of annual history ` +
        '(common after a recent IPO). Default growth and margin assumptions are averages of ' +
        'very few years; set them yourself rather than relying on the defaults.',
    });
  }

  return issues;
}
