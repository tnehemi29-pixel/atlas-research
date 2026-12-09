import { db, withRetry } from '@/lib/db';
import { CompanyNotFoundError } from '@/lib/services/financialDataService';
import {
  MAX_COST_OF_DEBT,
  MIN_COST_OF_DEBT,
  validateCostOfDebtSource,
} from '@/lib/valuation/costOfDebtAssumption';

export { CompanyNotFoundError };

/**
 * A saved cost-of-debt override is a decimal pre-tax rate (0.065 = 6.5%),
 * the same convention as every other rate in lib/valuation/. Negative rates
 * are nonsensical; anything above 100% is almost certainly a fat-fingered
 * percent-vs-decimal mistake (entering "6.5" instead of "0.065") rather than
 * a genuine assumption, even for a distressed borrower — reject both rather
 * than silently accept a value.
 */
export class InvalidCostOfDebtOverrideError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCostOfDebtOverrideError';
  }
}

function validateCostOfDebtOverride(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InvalidCostOfDebtOverrideError('costOfDebtOverride must be a finite number.');
  }
  if (value < MIN_COST_OF_DEBT || value > MAX_COST_OF_DEBT) {
    throw new InvalidCostOfDebtOverrideError(
      `costOfDebtOverride must be a decimal rate between ${MIN_COST_OF_DEBT} and ${MAX_COST_OF_DEBT} (e.g. 0.065 for 6.5%).`,
    );
  }
  return value;
}

/** Validates the optional free-text source that accompanies a saved rate
 * (same rules the Valuation page's input applies — see
 * lib/valuation/costOfDebtAssumption.ts). Absent/blank is `null`, never a
 * default; the source is optional at this layer only so pre-existing callers
 * that save a bare rate keep working — the Valuation UI asks for one. */
export function normalizeCostOfDebtSource(value: unknown): string | null {
  const result = validateCostOfDebtSource(value, { required: false });
  if (!result.ok) throw new InvalidCostOfDebtOverrideError(result.error);
  return result.source;
}

export interface CostOfDebtAssumption {
  costOfDebtOverride: number;
  costOfDebtOverrideSource: string | null;
}

/** The saved rate together with its source, or null if no override exists. */
export async function getCostOfDebtAssumption(
  rawTicker: string,
): Promise<CostOfDebtAssumption | null> {
  const ticker = rawTicker.trim().toUpperCase();
  const company = await withRetry(() =>
    db.company.findUnique({
      where: { ticker },
      select: { costOfDebtOverride: true, costOfDebtOverrideSource: true },
    }),
  );
  if (!company || company.costOfDebtOverride === null) return null;
  return {
    costOfDebtOverride: company.costOfDebtOverride,
    costOfDebtOverrideSource: company.costOfDebtOverrideSource,
  };
}

export async function getCostOfDebtOverride(rawTicker: string): Promise<number | null> {
  const ticker = rawTicker.trim().toUpperCase();
  const company = await withRetry(() =>
    db.company.findUnique({ where: { ticker }, select: { costOfDebtOverride: true } }),
  );
  return company?.costOfDebtOverride ?? null;
}

/**
 * Persists an explicit, user-supplied pre-tax cost-of-debt rate for a
 * company. Never invents or defaults a value — `value` must be exactly what
 * the caller (the Valuation page's Save action) supplies, and must already
 * have been typed in by a human.
 */
export async function saveCostOfDebtOverride(
  rawTicker: string,
  value: unknown,
  source?: unknown,
): Promise<number> {
  const ticker = rawTicker.trim().toUpperCase();
  const validated = validateCostOfDebtOverride(value);
  // Always written together with the rate: saving a new rate without a
  // source clears any previous source rather than leaving one that
  // described a different number.
  const validatedSource = normalizeCostOfDebtSource(source);

  const company = await db.company.findUnique({ where: { ticker }, select: { id: true } });
  if (!company) throw new CompanyNotFoundError(`No company found for "${ticker}".`);

  const updated = await db.company.update({
    where: { id: company.id },
    data: { costOfDebtOverride: validated, costOfDebtOverrideSource: validatedSource },
    select: { costOfDebtOverride: true },
  });
  return updated.costOfDebtOverride as number;
}

export async function clearCostOfDebtOverride(rawTicker: string): Promise<void> {
  const ticker = rawTicker.trim().toUpperCase();
  const company = await db.company.findUnique({ where: { ticker }, select: { id: true } });
  if (!company) throw new CompanyNotFoundError(`No company found for "${ticker}".`);

  await db.company.update({
    where: { id: company.id },
    data: { costOfDebtOverride: null, costOfDebtOverrideSource: null },
  });
}
