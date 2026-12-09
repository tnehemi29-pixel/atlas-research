import type { ValidationIssue } from '@/lib/shared/tagged';
import type { RateMethod } from './types';

/**
 * Pure (no I/O, no React) rules for the analyst-supplied pre-tax cost of
 * debt and its source — shared by the Valuation page's input UI and
 * lib/services/valuationOverrideService.ts so there is exactly one place
 * that decides what a valid rate/source is. Nothing here calculates or
 * defaults a cost of debt: it only validates and describes what an analyst
 * typed in.
 */

/** A saved rate is a decimal ratio (0.065 = 6.5%) — see
 * valuationOverrideService.ts. Inclusive bounds. */
export const MIN_COST_OF_DEBT = 0;
export const MAX_COST_OF_DEBT = 1;

export const MAX_COST_OF_DEBT_SOURCE_LENGTH = 500;

export type PercentParseResult = { ok: true; ratio: number } | { ok: false; error: string };

/** Parses what a person typed into a "percent" box (4.5 or 4.5% meaning
 * 4.5%) into the decimal ratio the rest of the app uses. Empty, non-numeric,
 * negative, and out-of-range input is rejected — never coerced to 0. */
export function parseCostOfDebtPercentInput(text: string): PercentParseResult {
  const trimmed = text.trim().replace(/%$/, '').trim();
  if (trimmed === '') {
    return { ok: false, error: 'Enter a pre-tax cost of debt as a percentage (for example 4.5).' };
  }
  if (trimmed.startsWith('-')) {
    return {
      ok: false,
      error: 'Cost of debt can’t be negative. Enter a rate between 0% and 100%.',
    };
  }
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return { ok: false, error: 'Enter a number, for example 4.5 for 4.5%.' };
  }

  const ratio = Number((Number(trimmed) / 100).toFixed(10));
  if (!Number.isFinite(ratio) || ratio < MIN_COST_OF_DEBT || ratio > MAX_COST_OF_DEBT) {
    return { ok: false, error: 'Enter a rate between 0% and 100%.' };
  }
  return { ok: true, ratio };
}

export type SourceValidationResult =
  | { ok: true; source: string | null }
  | { ok: false; error: string };

/** Validates the free-text source of an analyst assumption. Absent/blank is
 * `null` (never a fabricated default) unless `required`. Trimmed on the way
 * out so what's stored and displayed is exactly what was typed. */
export function validateCostOfDebtSource(
  value: unknown,
  options: { required: boolean },
): SourceValidationResult {
  if (value === undefined || value === null) {
    return options.required
      ? {
          ok: false,
          error: 'Add where this rate comes from (for example a debt footnote or a market source).',
        }
      : { ok: true, source: null };
  }
  if (typeof value !== 'string') return { ok: false, error: 'Source must be text.' };

  const trimmed = value.trim();
  if (trimmed === '') {
    return options.required
      ? {
          ok: false,
          error: 'Add where this rate comes from (for example a debt footnote or a market source).',
        }
      : { ok: true, source: null };
  }
  if (trimmed.length > MAX_COST_OF_DEBT_SOURCE_LENGTH) {
    return {
      ok: false,
      error: `Source must be ${MAX_COST_OF_DEBT_SOURCE_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, source: trimmed };
}

export type CostOfDebtDraftResult =
  | { ok: true; ratio: number; source: string | null }
  | { ok: false; errors: { percent?: string; source?: string } };

export function validateCostOfDebtAssumptionDraft(
  percentText: string,
  sourceText: string,
  options: { requireSource: boolean },
): CostOfDebtDraftResult {
  const percent = parseCostOfDebtPercentInput(percentText);
  const source = validateCostOfDebtSource(sourceText, { required: options.requireSource });
  if (percent.ok && source.ok) return { ok: true, ratio: percent.ratio, source: source.source };

  return {
    ok: false,
    errors: {
      ...(percent.ok ? {} : { percent: percent.error }),
      ...(source.ok ? {} : { source: source.error }),
    },
  };
}

/** True only for the one case the validator already labels as needing an
 * analyst (a company with debt whose interest expense isn't broken out) —
 * not for a debt-free company, which resolves WACC without a cost of debt. */
export function needsCostOfDebtAssumption(issues: ReadonlyArray<ValidationIssue>): boolean {
  return issues.some(
    (issue) =>
      issue.field === 'wacc' && issue.severity === 'ERROR' && issue.assumptionRequired === true,
  );
}

export type CostOfDebtProvenanceKind = 'analyst-assumption' | 'calculated' | 'unavailable';

export interface CostOfDebtProvenanceView {
  kind: CostOfDebtProvenanceKind;
  headline: string;
  sourceLine: string | null;
}

/** How the currently-active pre-tax cost of debt should be labelled, so an
 * analyst assumption is never presented as a company-reported or calculated
 * figure (and "unavailable" is never mistaken for either). */
export function describeCostOfDebtProvenance(input: {
  method: RateMethod;
  preTaxValue: number | null;
  savedRate: number | null;
  savedSource: string | null;
}): CostOfDebtProvenanceView {
  if (input.preTaxValue === null) {
    return { kind: 'unavailable', headline: 'Cost of debt: unavailable', sourceLine: null };
  }

  const formatted = `${(input.preTaxValue * 100).toFixed(2)}%`; // a rate, not a change — no leading '+'
  if (input.method !== 'user') {
    return {
      kind: 'calculated',
      headline: `Cost of debt: ${formatted} — Calculated`,
      sourceLine: 'Latest interest expense / total debt, from company-reported figures',
    };
  }

  const isSavedValue = input.savedRate !== null && input.savedRate === input.preTaxValue;
  return {
    kind: 'analyst-assumption',
    headline: `Cost of debt: ${formatted} — Analyst assumption`,
    sourceLine: !isSavedValue
      ? 'Not saved yet — no source recorded'
      : input.savedSource
        ? `Source: ${input.savedSource}`
        : 'Source: not recorded',
  };
}
