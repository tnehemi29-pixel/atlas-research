import type { FinancialPeriodData } from '@erp/types';
import type { GlossaryKey } from './glossary';
import {
  growthRate,
  netDebt,
  operatingMargin,
  safeDivide,
  totalDebt,
} from '@/lib/analytics/ratios';

/**
 * Plain-language metrics and risk flags for Atlas Retail. Every number is
 * computed from filed annual statements with the shared ratio functions;
 * every flag is a fixed rule with its threshold written down here and the
 * evidence (years and values) attached, so a reader can check it.
 *
 * Each metric and flag carries a `sourceId` naming the fiscal year and line
 * item it came from. The AI assistant cites these same ids.
 */

export type MetricFormat = 'currency' | 'percent' | 'multiple';

export interface RetailMetric {
  key: string;
  label: string;
  value: number | null;
  format: MetricFormat;
  /** One or two sentences on what the number means, for someone new to it. */
  explanation: string;
  /** e.g. "FY2024 10-K" */
  basis: string | null;
  sourceId: string;
  /** The Learn lesson that explains this metric. */
  learn: GlossaryKey;
}

export type RiskSeverity = 'high' | 'medium' | 'info';

export interface RetailRisk {
  key: string;
  severity: RiskSeverity;
  title: string;
  detail: string;
  /** The rule that fired, stated plainly, so the flag can be checked. */
  rule: string;
  sourceIds: string[];
}

export function annualPeriods(periods: FinancialPeriodData[]): FinancialPeriodData[] {
  return periods
    .filter((p) => p.periodType === 'annual')
    .slice()
    .sort((a, b) => a.fiscalYear - b.fiscalYear);
}

function basisOf(p: FinancialPeriodData | undefined): string | null {
  if (!p) return null;
  return `FY${p.fiscalYear}${p.filingType ? ` ${p.filingType}` : ''}`;
}

function cagr(first: number | null, last: number | null, years: number): number | null {
  if (first === null || last === null || first <= 0 || last <= 0 || years <= 0) return null;
  return Math.pow(last / first, 1 / years) - 1;
}

function debtOf(p: FinancialPeriodData): number | null {
  return totalDebt(p.balanceSheet.shortTermDebt, p.balanceSheet.longTermDebt);
}

function ebitdaOf(p: FinancialPeriodData): number | null {
  const ebit = p.incomeStatement.operatingIncome;
  const da = p.cashFlow.depreciationAmortization;
  return ebit === null || da === null ? null : ebit + da;
}

export function buildRetailMetrics(periods: FinancialPeriodData[]): RetailMetric[] {
  const annual = annualPeriods(periods);
  const latest = annual[annual.length - 1];
  const prior = annual[annual.length - 2];
  if (!latest) return [];
  const y = latest.fiscalYear;
  const first = annual[Math.max(0, annual.length - 4)];
  const cagrYears = first ? latest.fiscalYear - first.fiscalYear : 0;
  const is = latest.incomeStatement;
  const cf = latest.cashFlow;
  const debt = debtOf(latest);
  const ebitda = ebitdaOf(latest);

  return [
    {
      key: 'revenue',
      label: 'Revenue',
      value: is.revenue,
      format: 'currency',
      explanation: 'Total sales in the year: the top line everything else comes out of.',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:revenue`,
      learn: 'revenue',
    },
    {
      key: 'revenueGrowth',
      label: 'Revenue growth (1 yr)',
      value: growthRate(is.revenue, prior?.incomeStatement.revenue ?? null),
      format: 'percent',
      explanation: 'How much sales changed versus the year before.',
      basis: prior ? `FY${prior.fiscalYear} → FY${y}` : null,
      sourceId: `fin:FY${y}:revenueGrowth`,
      learn: 'revenueGrowth',
    },
    {
      key: 'revenueCagr',
      label: `Revenue growth per year (${cagrYears || '–'} yr)`,
      value: cagr(first?.incomeStatement.revenue ?? null, is.revenue, cagrYears),
      format: 'percent',
      explanation:
        'The steady yearly rate that would take revenue from the start to the end of the period. Smooths out one-off years.',
      basis: first && cagrYears > 0 ? `FY${first.fiscalYear} → FY${y}` : null,
      sourceId: `fin:FY${y}:revenueCagr`,
      learn: 'revenueCagr',
    },
    {
      key: 'operatingMargin',
      label: 'Operating margin',
      value: operatingMargin(is.operatingIncome, is.revenue),
      format: 'percent',
      explanation:
        'Of each dollar of sales, how much is left after running the business (before interest and tax).',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:operatingMargin`,
      learn: 'operatingMargin',
    },
    {
      key: 'netIncome',
      label: 'Net income',
      value: is.netIncome,
      format: 'currency',
      explanation:
        'Profit after every expense, interest and tax: what the accounts say was earned.',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:netIncome`,
      learn: 'netIncome',
    },
    {
      key: 'freeCashFlow',
      label: 'Free cash flow',
      value: cf.freeCashFlow,
      format: 'currency',
      explanation:
        'Cash from operations minus spending on equipment and buildings: the cash a business can actually hand back or reinvest.',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:freeCashFlow`,
      learn: 'freeCashFlow',
    },
    {
      key: 'netDebt',
      label: 'Net debt',
      value: netDebt(debt, latest.balanceSheet.cashAndEquivalents),
      format: 'currency',
      explanation: 'Borrowings minus cash. Negative means the company holds more cash than debt.',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:netDebt`,
      learn: 'netDebt',
    },
    {
      key: 'debtToEbitda',
      label: 'Debt to EBITDA',
      value: ebitda !== null && ebitda > 0 ? safeDivide(debt, ebitda) : null,
      format: 'multiple',
      explanation:
        'Years of operating earnings (before depreciation) it would take to repay all debt. Lenders often get cautious above about 3×.',
      basis: basisOf(latest),
      sourceId: `fin:FY${y}:debtToEbitda`,
      learn: 'debtToEbitda',
    },
  ];
}

export interface RiskContext {
  periods: FinancialPeriodData[];
  /** True when the financial data is a stale cached snapshot. */
  stale?: boolean;
}

export function deriveRetailRisks({ periods, stale }: RiskContext): RetailRisk[] {
  const annual = annualPeriods(periods);
  const risks: RetailRisk[] = [];
  const latest = annual[annual.length - 1];
  const prior = annual[annual.length - 2];
  if (!latest) return risks;
  const y = latest.fiscalYear;

  // 1. Revenue fell in the latest year.
  const growth = growthRate(latest.incomeStatement.revenue, prior?.incomeStatement.revenue ?? null);
  if (growth !== null && growth < 0) {
    risks.push({
      key: 'revenueDecline',
      severity: growth < -0.1 ? 'high' : 'medium',
      title: 'Sales shrank last year',
      detail: `Revenue fell ${(Math.abs(growth) * 100).toFixed(1)}% from FY${prior!.fiscalYear} to FY${y}.`,
      rule: 'Flagged when revenue is lower than the year before; high if down more than 10%.',
      sourceIds: [`fin:FY${y}:revenue`, `fin:FY${prior!.fiscalYear}:revenue`],
    });
  }

  // 2. Negative free cash flow in two or more of the last three years.
  const lastThree = annual.slice(-3);
  const negativeFcfYears = lastThree.filter(
    (p) => p.cashFlow.freeCashFlow !== null && p.cashFlow.freeCashFlow < 0,
  );
  if (negativeFcfYears.length >= 2) {
    risks.push({
      key: 'negativeFcf',
      severity: 'high',
      title: 'Burning cash',
      detail: `Free cash flow was negative in ${negativeFcfYears.length} of the last ${lastThree.length} years (${negativeFcfYears.map((p) => `FY${p.fiscalYear}`).join(', ')}). The company may need to borrow or issue shares.`,
      rule: 'Flagged when free cash flow is negative in at least 2 of the last 3 years.',
      sourceIds: negativeFcfYears.map((p) => `fin:FY${p.fiscalYear}:freeCashFlow`),
    });
  }

  // 3. Operating margin down more than 3 points over up to 3 years.
  const marginStart = annual[Math.max(0, annual.length - 4)];
  const mStart = marginStart
    ? operatingMargin(
        marginStart.incomeStatement.operatingIncome,
        marginStart.incomeStatement.revenue,
      )
    : null;
  const mEnd = operatingMargin(
    latest.incomeStatement.operatingIncome,
    latest.incomeStatement.revenue,
  );
  if (
    marginStart &&
    marginStart !== latest &&
    mStart !== null &&
    mEnd !== null &&
    mStart - mEnd > 0.03
  ) {
    risks.push({
      key: 'marginCompression',
      severity: 'medium',
      title: 'Profitability is slipping',
      detail: `Operating margin went from ${(mStart * 100).toFixed(1)}% in FY${marginStart.fiscalYear} to ${(mEnd * 100).toFixed(1)}% in FY${y}.`,
      rule: 'Flagged when operating margin falls more than 3 percentage points over up to 3 years.',
      sourceIds: [`fin:FY${marginStart.fiscalYear}:operatingMargin`, `fin:FY${y}:operatingMargin`],
    });
  }

  // 4. Leverage: net debt above 3x EBITDA.
  const nd = netDebt(debtOf(latest), latest.balanceSheet.cashAndEquivalents);
  const ebitda = ebitdaOf(latest);
  if (nd !== null && ebitda !== null && ebitda > 0 && nd / ebitda > 3) {
    risks.push({
      key: 'highLeverage',
      severity: nd / ebitda > 5 ? 'high' : 'medium',
      title: 'Carries a lot of debt',
      detail: `Net debt is ${(nd / ebitda).toFixed(1)}× EBITDA in FY${y}.`,
      rule: 'Flagged when net debt exceeds 3× EBITDA (operating income plus depreciation); high above 5×.',
      sourceIds: [`fin:FY${y}:netDebt`, `fin:FY${y}:debtToEbitda`],
    });
  }

  // 5. Interest coverage below 3x.
  const oi = latest.incomeStatement.operatingIncome;
  const ie = latest.incomeStatement.interestExpense;
  if (oi !== null && ie !== null && ie > 0 && oi / ie < 3) {
    risks.push({
      key: 'lowInterestCoverage',
      severity: oi / ie < 1.5 ? 'high' : 'medium',
      title: 'Interest payments take a big bite',
      detail: `Operating income covers interest ${(oi / ie).toFixed(1)}× in FY${y}.`,
      rule: 'Flagged when operating income is less than 3× interest expense; high below 1.5×.',
      sourceIds: [`fin:FY${y}:operatingIncome`, `fin:FY${y}:interestExpense`],
    });
  }

  // 6. Dilution: diluted share count up more than 3% a year.
  const shareStart = annual[Math.max(0, annual.length - 4)];
  const s0 = shareStart?.incomeStatement.dilutedSharesOutstanding ?? null;
  const s1 = latest.incomeStatement.dilutedSharesOutstanding;
  const shareYears = shareStart ? y - shareStart.fiscalYear : 0;
  const shareGrowth = cagr(s0, s1, shareYears);
  if (shareGrowth !== null && shareGrowth > 0.03) {
    risks.push({
      key: 'dilution',
      severity: 'medium',
      title: 'Share count is growing',
      detail: `Diluted shares rose about ${(shareGrowth * 100).toFixed(1)}% a year from FY${shareStart!.fiscalYear} to FY${y}, so each share owns a smaller slice.`,
      rule: 'Flagged when diluted shares outstanding grow more than 3% a year.',
      sourceIds: [`fin:FY${shareStart!.fiscalYear}:dilutedShares`, `fin:FY${y}:dilutedShares`],
    });
  }

  // 7. Net loss in the latest year.
  const ni = latest.incomeStatement.netIncome;
  if (ni !== null && ni < 0) {
    risks.push({
      key: 'netLoss',
      severity: 'medium',
      title: 'Lost money last year',
      detail: `Net income was negative in FY${y}.`,
      rule: 'Flagged when net income is below zero in the latest year.',
      sourceIds: [`fin:FY${y}:netIncome`],
    });
  }

  if (stale) {
    risks.push({
      key: 'staleData',
      severity: 'info',
      title: 'Data may be out of date',
      detail: 'The latest refresh from SEC filings failed, so this page shows the last saved copy.',
      rule: 'Shown when the financial data could not be refreshed.',
      sourceIds: [],
    });
  }

  const order: Record<RiskSeverity, number> = { high: 0, medium: 1, info: 2 };
  return risks.sort((a, b) => order[a.severity] - order[b.severity]);
}
