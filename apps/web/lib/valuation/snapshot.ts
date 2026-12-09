import type { CompanyOverview, FinancialPeriodData } from '@erp/types';
import { runDcf } from './engine';
import { deriveHistoricalYears } from './historicals';
import { buildMarketData } from './marketData';
import type { ScenarioDeltas } from './scenarios';
import type { DcfAssumptions, DcfMarketData } from './types';

/**
 * What a saved model version records about the data it was built on and the
 * values it produced. Computed on the server from stored financials so a
 * saved version can never carry numbers a client made up.
 */
export interface ValuationInputsSnapshot {
  marketData: DcfMarketData;
  latestFiscalYear: number | null;
  historicalYears: number;
}

export interface ValuationOutputsSnapshot {
  isValid: boolean;
  wacc: number | null;
  pvOfForecastFcf: number | null;
  terminalValuePresentValue: number | null;
  enterpriseValue: number | null;
  equityValue: number | null;
  impliedSharePrice: number | null;
  currentSharePrice: number | null;
  upsideDownside: number | null;
  issueCount: number;
}

export function buildValuationSnapshot(
  overview: CompanyOverview,
  periods: FinancialPeriodData[],
  assumptions: DcfAssumptions,
  scenarioDeltas?: ScenarioDeltas,
): { inputs: ValuationInputsSnapshot; outputs: ValuationOutputsSnapshot } {
  const historicals = deriveHistoricalYears(periods);
  const marketData = buildMarketData(overview, periods);
  const result = runDcf({ historicals, marketData, assumptions, scenarioDeltas });

  return {
    inputs: {
      marketData,
      latestFiscalYear: historicals[historicals.length - 1]?.fiscalYear ?? null,
      historicalYears: historicals.length,
    },
    outputs: {
      isValid: result.isValid,
      wacc: result.wacc.wacc.value,
      pvOfForecastFcf: result.pvOfForecastFcf,
      terminalValuePresentValue: result.terminalValue.presentValue,
      enterpriseValue: result.enterpriseValue,
      equityValue: result.equityValue,
      impliedSharePrice: result.impliedSharePrice,
      currentSharePrice: result.currentSharePrice,
      upsideDownside: result.upsideDownside,
      issueCount: result.issues.length,
    },
  };
}
