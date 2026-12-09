import { db } from '@/lib/db';

export interface ExploreCompany {
  ticker: string;
  name: string;
  sector: string | null;
  industry: string | null;
  /** Latest fiscal year with annual statements on file. */
  latestFiscalYear: number;
}

/** Companies that already have annual filings loaded, so their pages open
 * instantly. Anything else on SEC EDGAR can still be opened through search. */
export async function listResearchedCompanies(limit = 60): Promise<ExploreCompany[]> {
  const rows = await db.company.findMany({
    where: { financialPeriods: { some: { periodType: 'ANNUAL' } } },
    select: {
      ticker: true,
      name: true,
      sector: true,
      industry: true,
      financialPeriods: {
        where: { periodType: 'ANNUAL' },
        select: { fiscalYear: true },
        orderBy: { fiscalYear: 'desc' },
        take: 1,
      },
    },
    orderBy: { ticker: 'asc' },
    take: limit,
  });
  return rows.map((r) => ({
    ticker: r.ticker,
    name: r.name,
    sector: r.sector,
    industry: r.industry,
    latestFiscalYear: r.financialPeriods[0]?.fiscalYear ?? 0,
  }));
}

/** Well-known filers suggested to first-time users. Nothing about them is
 * pre-computed: their pages load from SEC filings when opened. */
export const STARTER_TICKERS: Array<{ ticker: string; name: string; why: string }> = [
  { ticker: 'COST', name: 'Costco', why: 'Steady retailer with thin margins: a good first DCF.' },
  { ticker: 'KO', name: 'Coca-Cola', why: 'Mature brand business: see what slow growth is worth.' },
  { ticker: 'MSFT', name: 'Microsoft', why: 'High margins: see how much the price assumes.' },
  { ticker: 'NKE', name: 'Nike', why: 'Consumer brand with a recent slowdown in sales.' },
];
