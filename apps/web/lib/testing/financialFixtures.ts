import type { CompanyOverview, FinancialPeriodData } from '@erp/types';

/**
 * Test-only builders for a simple, fully populated company. Every line item
 * is a fixed share of revenue, so expected engine outputs can be worked out
 * by hand in a test without reading the engine's code.
 */
export function makeAnnualPeriod(
  fiscalYear: number,
  revenue: number,
  overrides: {
    incomeStatement?: Partial<FinancialPeriodData['incomeStatement']>;
    balanceSheet?: Partial<FinancialPeriodData['balanceSheet']>;
    cashFlow?: Partial<FinancialPeriodData['cashFlow']>;
  } = {},
): FinancialPeriodData {
  return {
    fiscalYear,
    fiscalPeriod: 'FY',
    periodType: 'annual',
    periodStart: `${fiscalYear}-01-01`,
    periodEnd: `${fiscalYear}-12-31`,
    filingType: '10-K',
    filingDate: `${fiscalYear + 1}-02-15`,
    incomeStatement: {
      revenue,
      costOfRevenue: revenue * 0.4,
      grossProfit: revenue * 0.6,
      operatingExpenses: revenue * 0.4,
      operatingIncome: revenue * 0.2,
      interestExpense: revenue * 0.005,
      pretaxIncome: revenue * 0.195,
      incomeTax: revenue * 0.195 * 0.21,
      netIncome: revenue * 0.195 * 0.79,
      eps: null,
      dilutedEps: null,
      basicSharesOutstanding: 100_000_000,
      dilutedSharesOutstanding: 100_000_000,
      ...overrides.incomeStatement,
    },
    balanceSheet: {
      cashAndEquivalents: revenue * 0.15,
      shortTermInvestments: null,
      accountsReceivable: revenue * 0.1,
      inventory: revenue * 0.05,
      totalCurrentAssets: revenue * 0.35,
      ppe: revenue * 0.5,
      goodwill: null,
      intangibleAssets: null,
      totalAssets: revenue * 1.2,
      accountsPayable: revenue * 0.08,
      shortTermDebt: revenue * 0.02,
      longTermDebt: revenue * 0.08,
      totalCurrentLiabilities: revenue * 0.15,
      totalLiabilities: revenue * 0.5,
      stockholdersEquity: revenue * 0.7,
      ...overrides.balanceSheet,
    },
    cashFlow: {
      operatingCashFlow: revenue * 0.22,
      capex: revenue * 0.06,
      investingCashFlow: null,
      financingCashFlow: null,
      freeCashFlow: revenue * 0.16,
      depreciationAmortization: revenue * 0.05,
      stockBasedCompensation: null,
      changeInWorkingCapital: null,
      ...overrides.cashFlow,
    },
  };
}

/** Five years of 5% growth ending at `lastRevenue` in `lastYear`. */
export function makeAnnualHistory(
  lastYear = 2025,
  lastRevenue = 1_000_000_000,
): FinancialPeriodData[] {
  return Array.from({ length: 5 }, (_, i) => {
    const year = lastYear - 4 + i;
    return makeAnnualPeriod(year, lastRevenue / Math.pow(1.05, 4 - i));
  });
}

export function makeOverview(
  ticker: string,
  overrides: Partial<CompanyOverview> = {},
): CompanyOverview {
  return {
    ticker,
    name: `${ticker} Test Co.`,
    exchange: 'NASDAQ',
    sector: 'Technology',
    industry: 'Software',
    country: 'US',
    logoUrl: null,
    price: 50,
    changePercent: 0,
    marketCap: 5_000_000_000,
    yearHigh: 60,
    yearLow: 40,
    beta: 1.1,
    quoteUpdatedAt: new Date().toISOString(),
    stale: false,
    ...overrides,
  };
}
