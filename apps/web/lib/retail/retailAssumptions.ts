import { runDcf } from '@/lib/valuation/engine';
import type {
  DcfAssumptions,
  DcfMarketData,
  DcfResult,
  HistoricalYear,
  WaccResult,
} from '@/lib/valuation/types';

/**
 * The four plain-language knobs Retail exposes, mapped onto the ordinary
 * DcfAssumptions the shared engine and saved models already use. Nothing here
 * calculates a value itself: it only rewrites assumptions and hands them to
 * runDcf.
 *
 * Discount rate: the engine builds WACC from its parts, so instead of
 * overriding the result we solve for the equity risk premium that produces
 * the chosen WACC. WACC = We·(rf + β·ERP) + Wd·kd(1−t) is linear in ERP:
 *   ERP = ((target − Wd·kd(1−t)) / We − rf) / β
 * The ERP that results is shown to the user, saved models stay ordinary
 * assumptions, and bear/bull still shift ERP the same way they always do.
 */

export interface RetailInputs {
  /** Same revenue growth for every forecast year. */
  revenueGrowth?: number | null;
  /** Same operating (EBIT) margin for every forecast year. */
  operatingMargin?: number | null;
  /** Target WACC. */
  discountRate?: number | null;
  /** Perpetuity growth after the forecast. */
  terminalGrowth?: number | null;
  /** A share price the user typed because none was retrieved. */
  sharePrice?: number | null;
  /** Pre-tax interest rate on debt, typed by the user when the filing does not
   * report interest expense. Same engine field Enterprise analysts fill in. */
  costOfDebt?: number | null;
}

export function erpForTargetWacc(wacc: WaccResult, target: number): number | null {
  const rf = wacc.riskFreeRate.value;
  const beta = wacc.beta.value;
  const we = wacc.equityWeight.value;
  const wd = wacc.debtWeight.value;
  const kdAfterTax = wacc.afterTaxCostOfDebt.value;
  if (we === null || wd === null || we <= 0 || beta <= 0) return null;
  if (wd > 0 && kdAfterTax === null) return null;
  const debtPart = wd > 0 ? wd * (kdAfterTax ?? 0) : 0;
  const erp = ((target - debtPart) / we - rf) / beta;
  return Number.isFinite(erp) ? erp : null;
}

export interface AppliedInputs {
  assumptions: DcfAssumptions;
  marketData: DcfMarketData;
  /** Set when the requested discount rate can't be reached by changing the
   * equity risk premium (no market value, zero beta, negative premium). */
  discountRateError: string | null;
}

export function applyRetailInputs(
  defaults: DcfAssumptions,
  marketData: DcfMarketData,
  historicals: HistoricalYear[],
  inputs: RetailInputs,
): AppliedInputs {
  let md = marketData;
  let a: DcfAssumptions = {
    ...defaults,
    terminalValue: { ...defaults.terminalValue, method: 'perpetuityGrowth' },
  };

  if (inputs.sharePrice != null && marketData.currentSharePrice === null) {
    md = { ...marketData, currentSharePrice: inputs.sharePrice };
    const shares = marketData.dilutedSharesOutstanding;
    if (marketData.marketCapitalization === null && shares !== null) {
      a = { ...a, wacc: { ...a.wacc, marketCapOverride: inputs.sharePrice * shares } };
    }
  }
  if (inputs.costOfDebt != null) {
    a = {
      ...a,
      wacc: { ...a.wacc, costOfDebtMethod: 'user', costOfDebtUser: inputs.costOfDebt },
    };
  }
  if (inputs.revenueGrowth != null) {
    a = {
      ...a,
      revenue: {
        ...a.revenue,
        method: 'userGrowth',
        userGrowthRates: Array.from(
          { length: a.forecastYears },
          () => inputs.revenueGrowth as number,
        ),
      },
    };
  }
  if (inputs.operatingMargin != null) {
    a = { ...a, margin: { ...a.margin, method: 'user', userMargin: inputs.operatingMargin } };
  }
  if (inputs.terminalGrowth != null) {
    a = {
      ...a,
      terminalValue: { ...a.terminalValue, perpetuityGrowthRate: inputs.terminalGrowth },
    };
  }

  let discountRateError: string | null = null;
  if (inputs.discountRate != null) {
    const probe = runDcf({ historicals, marketData: md, assumptions: a });
    const erp = erpForTargetWacc(probe.wacc, inputs.discountRate);
    if (erp === null) {
      discountRateError =
        'The discount rate can’t be set until the company’s market value is known.';
    } else if (erp < 0) {
      discountRateError =
        'That discount rate is below what the company’s debt alone costs plus the risk-free rate. Pick a higher one.';
    } else {
      a = { ...a, wacc: { ...a.wacc, equityRiskPremium: erp } };
    }
  }

  return { assumptions: a, marketData: md, discountRateError };
}

export interface RetailDriverValues {
  revenueGrowth: number | null;
  operatingMargin: number | null;
  discountRate: number | null;
  terminalGrowth: number;
}

/** What the model is actually using, averaged over the forecast, for showing
 * next to each slider. */
export function currentDriverValues(
  result: DcfResult,
  assumptions: DcfAssumptions,
): RetailDriverValues {
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  return {
    revenueGrowth: avg(result.forecast.map((f) => f.revenueGrowth)),
    operatingMargin: avg(result.forecast.map((f) => f.ebitMargin)),
    discountRate: result.wacc.wacc.value,
    terminalGrowth: assumptions.terminalValue.perpetuityGrowthRate,
  };
}
