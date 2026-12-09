'use client';

import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api/companies';
import {
  MAX_COST_OF_DEBT_SOURCE_LENGTH,
  validateCostOfDebtAssumptionDraft,
} from '@/lib/valuation/costOfDebtAssumption';

/** Anchor for the ValidationIssues banner's "Go to the input" link. */
export const COST_OF_DEBT_INPUT_ANCHOR = 'wacc-cost-of-debt';

const DEPENDENCY_STEPS = [
  'Analyst assumption',
  'Pre-tax cost of debt',
  'WACC',
  'DCF valuation',
] as const;

/** Compact "what does this input feed" chain — wraps on narrow screens
 * instead of overflowing. */
function AssumptionDependencyChain() {
  return (
    <ol
      className="text-ink/70 mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs"
      aria-label="How this assumption flows through the model"
    >
      {DEPENDENCY_STEPS.map((step, index) => (
        <li key={step} className="flex items-center gap-1.5">
          <span className="rounded-full border border-blue-200 bg-white px-2 py-0.5 font-medium text-blue-800">
            {step}
          </span>
          {index < DEPENDENCY_STEPS.length - 1 && (
            <span aria-hidden="true" className="text-blue-400">
              →
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

interface CostOfDebtAssumptionCardProps {
  /** Persists the assumption and applies it to the model. Receives the
   * validated decimal rate (0.045 = 4.5%) and the trimmed source. */
  onSubmit: (rate: number, source: string) => Promise<void>;
}

/**
 * Shown when the model can't derive a historical cost of debt (the latest
 * filing doesn't break out interest expense) and no analyst assumption has
 * been saved yet. It never proposes or pre-fills a value or a source: the
 * analyst supplies both, and both are required here so a saved assumption
 * always says where it came from.
 */
export function CostOfDebtAssumptionCard({ onSubmit }: CostOfDebtAssumptionCardProps) {
  const [percentText, setPercentText] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [touched, setTouched] = useState({ percent: false, source: false });
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const draft = validateCostOfDebtAssumptionDraft(percentText, sourceText, { requireSource: true });
  const percentError =
    !draft.ok && (attempted || touched.percent) ? draft.errors.percent : undefined;
  const sourceError = !draft.ok && (attempted || touched.source) ? draft.errors.source : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setApiError(null);
    if (!draft.ok || draft.source === null) return;

    setSaving(true);
    try {
      await onSubmit(draft.ratio, draft.source);
    } catch (error) {
      setApiError(
        error instanceof ApiError ? error.message : 'Failed to save the cost-of-debt assumption.',
      );
    } finally {
      setSaving(false);
    }
  }

  const fieldClass = (hasError: boolean) =>
    `flex items-center rounded-lg border bg-white px-2 py-1.5 focus-within:border-accent ${hasError ? 'border-red-400' : 'border-ink/15'}`;
  const inputClass = 'text-ink w-full min-w-0 bg-transparent text-base outline-none sm:text-sm';

  return (
    <section
      id={COST_OF_DEBT_INPUT_ANCHOR}
      aria-labelledby="cost-of-debt-needed-heading"
      className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:p-5"
    >
      <h3 id="cost-of-debt-needed-heading" className="text-sm font-semibold text-blue-900">
        One assumption needed
      </h3>
      <p className="mt-1 text-sm text-blue-900/90">
        Atlas couldn&apos;t calculate a historical cost of debt because interest expense is not
        separately reported in the latest filing. Enter a sourced pre-tax cost-of-debt assumption to
        complete WACC.
      </p>
      <p className="mt-2 text-xs text-blue-900/70">
        Cost of debt is used in WACC. Because WACC sets the discount rate, this assumption directly
        affects the DCF valuation. Atlas doesn&apos;t estimate it for you — the rate and its source
        stay yours.
      </p>
      <AssumptionDependencyChain />

      <form onSubmit={handleSubmit} noValidate className="mt-4">
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[11rem_1fr]">
          <div className="flex flex-col gap-1 text-xs">
            <label
              htmlFor={`${COST_OF_DEBT_INPUT_ANCHOR}-rate`}
              className="text-ink/60 uppercase tracking-wide"
            >
              Pre-tax cost of debt <span className="text-red-700">*</span>
            </label>
            <div className={fieldClass(Boolean(percentError))}>
              <input
                id={`${COST_OF_DEBT_INPUT_ANCHOR}-rate`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                required
                aria-required="true"
                aria-invalid={Boolean(percentError)}
                aria-describedby={
                  percentError ? `${COST_OF_DEBT_INPUT_ANCHOR}-rate-error` : undefined
                }
                value={percentText}
                onChange={(event) => setPercentText(event.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, percent: true }))}
                className={`${inputClass} text-right font-mono tabular-nums`}
              />
              <span className="text-ink/40 ml-1 text-xs">%</span>
            </div>
            {percentError && (
              <p
                id={`${COST_OF_DEBT_INPUT_ANCHOR}-rate-error`}
                role="alert"
                className="text-xs text-red-700"
              >
                {percentError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1 text-xs">
            <label
              htmlFor={`${COST_OF_DEBT_INPUT_ANCHOR}-source`}
              className="text-ink/60 uppercase tracking-wide"
            >
              Source <span className="text-red-700">*</span>
            </label>
            <div className={fieldClass(Boolean(sourceError))}>
              <input
                id={`${COST_OF_DEBT_INPUT_ANCHOR}-source`}
                type="text"
                autoComplete="off"
                required
                aria-required="true"
                aria-invalid={Boolean(sourceError)}
                aria-describedby={`${COST_OF_DEBT_INPUT_ANCHOR}-source-help${sourceError ? ` ${COST_OF_DEBT_INPUT_ANCHOR}-source-error` : ''}`}
                maxLength={MAX_COST_OF_DEBT_SOURCE_LENGTH}
                placeholder="e.g. company debt disclosure, annual report, or credit-market source"
                value={sourceText}
                onChange={(event) => setSourceText(event.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, source: true }))}
                className={inputClass}
              />
            </div>
            {sourceError ? (
              <p
                id={`${COST_OF_DEBT_INPUT_ANCHOR}-source-error`}
                role="alert"
                className="text-xs text-red-700"
              >
                {sourceError}
              </p>
            ) : null}
            <p id={`${COST_OF_DEBT_INPUT_ANCHOR}-source-help`} className="text-ink/50 text-xs">
              Where this rate comes from, so anyone reviewing the model can trace it.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-accent w-full rounded-lg px-3 py-2 text-xs font-medium text-white disabled:opacity-50 sm:w-auto sm:py-1.5"
          >
            {saving ? 'Saving…' : 'Apply and save assumption'}
          </button>
          <span className="text-ink/50 text-xs">
            Saved for this company and shown as an analyst assumption.
          </span>
        </div>
        {apiError && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {apiError}
          </p>
        )}
      </form>
    </section>
  );
}
