import type { DcfAssumptions } from './types';

/** Seeds default assumptions with the viewer's saved cost-of-debt choice.
 * The same rule the Enterprise valuation page uses, so both products start
 * from identical numbers for the same user. */
export function withSavedCostOfDebt(
  defaults: DcfAssumptions,
  savedCostOfDebt: number | null,
): DcfAssumptions {
  if (savedCostOfDebt === null) return defaults;
  return {
    ...defaults,
    wacc: { ...defaults.wacc, costOfDebtMethod: 'user', costOfDebtUser: savedCostOfDebt },
  };
}
