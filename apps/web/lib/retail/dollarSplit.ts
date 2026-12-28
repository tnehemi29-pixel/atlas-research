import type { FinancialPeriodData } from '@erp/types';
import { annualPeriods } from './insights';

export interface DollarPart {
  key: 'cost' | 'operating' | 'other' | 'profit';
  label: string;
  /** Dollars out of every $100 of sales, from filed figures. */
  dollars: number;
}

export interface DollarSplit {
  fiscalYear: number;
  /** e.g. "FY2026 10-K" */
  basis: string;
  profit: number;
  /** Profit per $100 the year before, or null when not reported. */
  priorProfit: number | null;
  /** The full breakdown, or null when a line is missing or a step is negative
   * (a loss, or a tax benefit), where slices of $100 would mislead. */
  parts: DollarPart[] | null;
}

/** What happened to every $100 of the latest year's sales. */
export function splitHundredDollars(periods: FinancialPeriodData[]): DollarSplit | null {
  const annual = annualPeriods(periods);
  const latest = annual[annual.length - 1];
  if (!latest) return null;
  const { revenue, grossProfit, operatingIncome, netIncome } = latest.incomeStatement;
  if (revenue === null || revenue <= 0 || netIncome === null) return null;
  const per100 = (v: number) => (v / revenue) * 100;

  const prior = annual[annual.length - 2]?.incomeStatement;
  const priorProfit =
    prior && prior.revenue !== null && prior.revenue > 0 && prior.netIncome !== null
      ? (prior.netIncome / prior.revenue) * 100
      : null;

  let parts: DollarPart[] | null = null;
  if (grossProfit !== null && operatingIncome !== null) {
    const candidate: DollarPart[] = [
      { key: 'cost', label: 'Making and delivering it', dollars: per100(revenue - grossProfit) },
      {
        key: 'operating',
        label: 'Running the business',
        dollars: per100(grossProfit - operatingIncome),
      },
      {
        key: 'other',
        label: 'Tax, interest and other',
        dollars: per100(operatingIncome - netIncome),
      },
      { key: 'profit', label: 'Left as profit', dollars: per100(netIncome) },
    ];
    if (candidate.every((p) => p.dollars >= 0)) parts = candidate;
  }

  return {
    fiscalYear: latest.fiscalYear,
    basis: `FY${latest.fiscalYear}${latest.filingType ? ` ${latest.filingType}` : ''}`,
    profit: per100(netIncome),
    priorProfit,
    parts,
  };
}
