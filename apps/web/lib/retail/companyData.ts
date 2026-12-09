import { cache } from 'react';
import type { CompanyFinancialsResponse, CompanyOverview } from '@erp/types';
import { ensureCompanyByTicker, getCompanyOverview } from '@/lib/services/companyService';
import { getFinancials } from '@/lib/services/financialDataService';
import { getScopedCostOfDebtAssumption } from '@/lib/services/valuationOverrideService';
import { ProviderNotConfiguredError, ProviderRequestError } from '@/lib/providers/fmp';
import { resolveCik } from '@/lib/providers/secEdgar';
import { buildMarketData } from '@/lib/valuation/marketData';
import { buildDefaultAssumptions } from '@/lib/valuation/engine';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { assessDcfFit, type DcfFitIssue } from '@/lib/valuation/sectorFit';
import { withSavedCostOfDebt } from '@/lib/valuation/userAssumptions';
import type { DcfAssumptions, DcfMarketData, HistoricalYear } from '@/lib/valuation/types';
import {
  buildRetailMetrics,
  deriveRetailRisks,
  type RetailMetric,
  type RetailRisk,
} from './insights';

/**
 * Everything a Retail company page needs, loaded once per request (React
 * cache dedupes the layout and the page). Uses the same services and
 * engines as Enterprise; nothing here recalculates a number differently.
 */

export interface RetailCompanyData {
  overview: CompanyOverview;
  /** True when no market quote is available (price, market cap, beta). */
  quoteMissing: boolean;
  financials: CompanyFinancialsResponse | null;
  historicals: HistoricalYear[];
  marketData: DcfMarketData;
  assumptions: DcfAssumptions;
  costOfDebtScope: 'user' | 'legacyShared' | null;
  fitIssues: DcfFitIssue[];
  metrics: RetailMetric[];
  risks: RetailRisk[];
}

export type RetailCompanyResult =
  | { status: 'ok'; data: RetailCompanyData }
  | { status: 'notFound' }
  | { status: 'unavailable' };

/** Market profile, or a bare SEC identity when the market-data provider is
 * not configured or down (prices then show as unavailable, never guessed). */
async function loadOverview(ticker: string): Promise<CompanyOverview | null> {
  try {
    return await getCompanyOverview(ticker);
  } catch (error) {
    if (!(error instanceof ProviderNotConfiguredError || error instanceof ProviderRequestError))
      throw error;
    const identity = await resolveCik(ticker);
    if (!identity) return null;
    const company = await ensureCompanyByTicker(ticker, identity.name);
    return {
      ticker: company.ticker,
      name: company.name,
      exchange: company.exchange,
      sector: company.sector,
      industry: company.industry,
      country: company.country,
      logoUrl: company.logoUrl,
      price: company.price,
      changePercent: company.changePercent,
      marketCap: company.marketCap,
      yearHigh: company.yearHigh,
      yearLow: company.yearLow,
      beta: company.beta,
      quoteUpdatedAt: company.quoteUpdatedAt?.toISOString() ?? null,
      stale: true,
    };
  }
}

export const loadRetailCompany = cache(
  async (rawTicker: string, userId: string | null): Promise<RetailCompanyResult> => {
    const ticker = rawTicker.trim().toUpperCase();
    let overview: CompanyOverview | null;
    try {
      overview = await loadOverview(ticker);
    } catch {
      return { status: 'unavailable' };
    }
    if (!overview) return { status: 'notFound' };

    let financials: CompanyFinancialsResponse | null = null;
    try {
      financials = await getFinancials(ticker, 'annual');
    } catch {
      financials = null;
    }
    const periods = financials?.periods ?? [];

    let scoped = null;
    try {
      scoped = await getScopedCostOfDebtAssumption(userId, ticker);
    } catch {
      return { status: 'unavailable' };
    }

    const marketData = buildMarketData(overview, periods);
    return {
      status: 'ok',
      data: {
        overview,
        quoteMissing: overview.price === null,
        financials,
        historicals: deriveHistoricalYears(periods),
        marketData,
        assumptions: withSavedCostOfDebt(
          buildDefaultAssumptions(marketData),
          scoped?.costOfDebtOverride ?? null,
        ),
        costOfDebtScope: scoped?.scope ?? null,
        fitIssues: assessDcfFit(overview, periods),
        metrics: buildRetailMetrics(periods),
        risks: deriveRetailRisks({ periods, stale: financials?.stale }),
      },
    };
  },
);
