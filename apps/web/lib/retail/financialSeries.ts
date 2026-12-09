import type { FinancialPeriodData } from '@erp/types';
import { grossMargin, netMargin, operatingMargin, totalDebt } from '@/lib/analytics/ratios';
import { annualPeriods } from './insights';

/** One row per fiscal year for the Retail charts, computed with the shared
 * ratio functions. Missing values stay null so charts show gaps, not zeros. */
export interface FinancialSeriesRow {
  year: string;
  revenue: number | null;
  netIncome: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  operatingCashFlow: number | null;
  capex: number | null;
  freeCashFlow: number | null;
  totalDebt: number | null;
  cash: number | null;
  filing: string | null;
}

export function buildFinancialSeries(
  periods: FinancialPeriodData[],
  maxYears = 10,
): FinancialSeriesRow[] {
  return annualPeriods(periods)
    .slice(-maxYears)
    .map((p) => {
      const is = p.incomeStatement;
      const bs = p.balanceSheet;
      const cf = p.cashFlow;
      return {
        year: `FY${p.fiscalYear}`,
        revenue: is.revenue,
        netIncome: is.netIncome,
        grossMargin: grossMargin(is.grossProfit, is.revenue),
        operatingMargin: operatingMargin(is.operatingIncome, is.revenue),
        netMargin: netMargin(is.netIncome, is.revenue),
        operatingCashFlow: cf.operatingCashFlow,
        capex: cf.capex,
        freeCashFlow: cf.freeCashFlow,
        totalDebt: totalDebt(bs.shortTermDebt, bs.longTermDebt),
        cash: bs.cashAndEquivalents,
        filing: p.filingType
          ? `${p.filingType}${p.filingDate ? ` filed ${p.filingDate.slice(0, 10)}` : ''}`
          : null,
      };
    });
}
