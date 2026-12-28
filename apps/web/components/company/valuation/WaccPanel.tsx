'use client';

import { useState } from 'react';
import type { DcfAssumptions, DcfMarketData, RateMethod, WaccResult } from '@/lib/valuation/types';
import { formatCompactCurrency, formatRatioAsPercent } from '@/lib/utils/format';
import { ApiError } from '@/lib/api/companies';
import {
  MAX_COST_OF_DEBT_SOURCE_LENGTH,
  describeCostOfDebtProvenance,
  validateCostOfDebtSource,
} from '@/lib/valuation/costOfDebtAssumption';
import { NumberField, PercentField, SelectField } from './fields';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CostOfDebtAssumptionCard } from './CostOfDebtAssumptionCard';

const COST_OF_DEBT_METHODS: ReadonlyArray<{ value: RateMethod; label: string }> = [
  { value: 'historical', label: 'Calculated (interest expense / total debt)' },
  { value: 'user', label: 'User-Defined' },
];

interface WaccPanelProps {
  assumptions: DcfAssumptions;
  onChange: (next: DcfAssumptions) => void;
  wacc: WaccResult;
  /** The raw, un-overridden market data — used only to decide whether the
   * market-cap override field should be visible (when the retrieved value
   * is null) and to seed a sensible starting label, independent of whatever
   * value `wacc.marketCapitalization` currently resolves to. */
  marketData: DcfMarketData;
  /** The cost-of-debt value currently saved for this company (null if none
   * has ever been explicitly saved) — distinct from `assumptions.wacc.
   * costOfDebtUser`, which is just whatever is currently typed/being
   * explored and may not match what's saved. */
  savedCostOfDebtOverride: number | null;
  /** The source saved alongside `savedCostOfDebtOverride`, if one was recorded. */
  savedCostOfDebtSource: string | null;
  /** True when the model can't resolve WACC only because a company with debt
   * has no derivable cost of debt (see needsCostOfDebtAssumption). */
  needsCostOfDebtAssumption: boolean;
  onSaveCostOfDebtOverride: (value: number, source: string | null) => Promise<void>;
  onClearCostOfDebtOverride: () => Promise<void>;
}

function OutputRow({
  label,
  value,
  source,
  note,
  badgeLabel,
  unavailable,
}: {
  label: string;
  value: string;
  source: WaccResult['wacc']['source'];
  note?: string;
  badgeLabel?: string;
  unavailable?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-ink/60 text-xs">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-ink text-sm tabular-nums">{value}</span>
        <ProvenanceBadge source={source} note={note} label={badgeLabel} unavailable={unavailable} />
      </div>
    </div>
  );
}

const MIN_COST_OF_DEBT = 0;
const MAX_COST_OF_DEBT = 1;
const MAX_SOURCE_INPUT_LENGTH = MAX_COST_OF_DEBT_SOURCE_LENGTH;

/**
 * Which saved-cost-of-debt status/management UI (if any) the panel should
 * show, and how — kept as a pure function of just the three inputs it
 * actually depends on so it's testable without rendering anything (no
 * React Testing Library exists anywhere in this codebase; every other test
 * here is a plain function/service test, and this follows that same
 * convention rather than introducing a new one for a single component).
 *
 * The saved override is a company-level DB value, entirely independent of
 * which method is currently selected locally — switching the "Cost of Debt
 * Method" dropdown is pure local exploration and never deletes or modifies
 * it, so a saved value must stay visible (and clearable) even while the
 * user is looking at the calculated/historical method.
 */
export type CostOfDebtStatusView =
  | { visible: false }
  | { visible: true; mode: 'saved-other-method' }
  | { visible: true; mode: 'saved-matches' }
  | { visible: true; mode: 'saved-diverged' }
  | { visible: true; mode: 'unsaved' };

export function resolveCostOfDebtStatusView(
  costOfDebtMethod: RateMethod,
  costOfDebtUser: number,
  savedCostOfDebtOverride: number | null,
): CostOfDebtStatusView {
  if (costOfDebtMethod !== 'user') {
    return savedCostOfDebtOverride !== null
      ? { visible: true, mode: 'saved-other-method' }
      : { visible: false };
  }
  if (savedCostOfDebtOverride === null) return { visible: true, mode: 'unsaved' };
  return savedCostOfDebtOverride === costOfDebtUser
    ? { visible: true, mode: 'saved-matches' }
    : { visible: true, mode: 'saved-diverged' };
}

export function WaccPanel({
  assumptions,
  onChange,
  wacc,
  marketData,
  savedCostOfDebtOverride,
  savedCostOfDebtSource,
  needsCostOfDebtAssumption,
  onSaveCostOfDebtOverride,
  onClearCostOfDebtOverride,
}: WaccPanelProps) {
  const w = assumptions.wacc;
  // Deliberately never seeded from the saved source: a saved source describes
  // the saved rate only, so a new/edited rate must get a source typed for it
  // (or none) — never silently inherit the previous rate's. Reset to empty
  // after every save/clear for the same reason.
  const [sourceDraft, setSourceDraft] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'clearing' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  function update(patch: Partial<DcfAssumptions['wacc']>) {
    onChange({ ...assumptions, wacc: { ...w, ...patch } });
  }

  const isValidCostOfDebt =
    Number.isFinite(w.costOfDebtUser) &&
    w.costOfDebtUser >= MIN_COST_OF_DEBT &&
    w.costOfDebtUser <= MAX_COST_OF_DEBT;
  const statusView = resolveCostOfDebtStatusView(
    w.costOfDebtMethod,
    w.costOfDebtUser,
    savedCostOfDebtOverride,
  );
  const sourceDraftCheck = validateCostOfDebtSource(sourceDraft, { required: false });
  // The dedicated "One assumption needed" card replaces the bare input only
  // while nothing has been saved and the calculated method is what's blocked.
  const showAssumptionCard =
    needsCostOfDebtAssumption &&
    savedCostOfDebtOverride === null &&
    w.costOfDebtMethod === 'historical';
  const provenance = describeCostOfDebtProvenance({
    method: w.costOfDebtMethod,
    preTaxValue: wacc.preTaxCostOfDebt.value,
    savedRate: savedCostOfDebtOverride,
    savedSource: savedCostOfDebtSource,
  });

  async function handleSave() {
    setSaveStatus('saving');
    setSaveError(null);
    try {
      await onSaveCostOfDebtOverride(
        w.costOfDebtUser,
        sourceDraftCheck.ok ? sourceDraftCheck.source : null,
      );
      setSourceDraft('');
      setSaveStatus('idle');
    } catch (error) {
      setSaveStatus('error');
      setSaveError(
        error instanceof ApiError ? error.message : 'Failed to save the cost-of-debt assumption.',
      );
    }
  }

  async function handleClear() {
    setSaveStatus('clearing');
    setSaveError(null);
    try {
      await onClearCostOfDebtOverride();
      setSourceDraft('');
      setSaveStatus('idle');
    } catch (error) {
      setSaveStatus('error');
      setSaveError(
        error instanceof ApiError
          ? error.message
          : 'Failed to clear the saved cost-of-debt assumption.',
      );
    }
  }

  return (
    <section id="wacc" className="mt-8">
      <h2 className="text-ink font-serif text-xl font-semibold">WACC</h2>
      <p className="text-ink/60 mt-1 text-xs">
        Cost of Equity = Risk-free Rate + Beta x Equity Risk Premium. WACC = (Equity Weight x Cost
        of Equity) + (Debt Weight x After-tax Cost of Debt). Nothing here is fabricated — market
        inputs are retrieved where available and otherwise left for you to enter.
      </p>

      {showAssumptionCard && (
        <CostOfDebtAssumptionCard
          onSubmit={(rate, source) => onSaveCostOfDebtOverride(rate, source)}
        />
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="border-ink/10 bg-paper rounded-xl border p-4">
          <h3 className="text-ink text-sm font-semibold">Inputs</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <PercentField
              label="Risk-free rate"
              value={w.riskFreeRate}
              onChange={(value) => update({ riskFreeRate: value })}
            />
            <PercentField
              label="Equity risk premium"
              value={w.equityRiskPremium}
              onChange={(value) => update({ equityRiskPremium: value })}
            />
            <NumberField
              label="Beta"
              step={0.05}
              value={w.beta}
              onChange={(value) => update({ beta: value, betaSource: 'user' })}
            />
            <SelectField
              label="Cost of debt method"
              value={w.costOfDebtMethod}
              options={COST_OF_DEBT_METHODS}
              onChange={(method) => update({ costOfDebtMethod: method })}
            />
            {!showAssumptionCard &&
              (w.costOfDebtMethod === 'user' || wacc.preTaxCostOfDebt.value === null) && (
                <PercentField
                  label={
                    w.costOfDebtMethod === 'historical'
                      ? 'Pre-tax cost of debt (not broken out in this company’s filings — enter it to unblock WACC)'
                      : 'Pre-tax cost of debt'
                  }
                  placeholder="Not entered"
                  // The stored 5% is only a starting value; the model ignores it until
                  // someone types a rate, so it must not look entered.
                  value={w.costOfDebtMethod === 'user' ? w.costOfDebtUser : NaN}
                  onChange={(value) => update({ costOfDebtUser: value, costOfDebtMethod: 'user' })}
                />
              )}
          </div>

          {statusView.visible && (
            <div className="border-ink/10 mt-3 border-t pt-3">
              {statusView.mode === 'saved-other-method' ? (
                // A saved override exists for this company, but the user is
                // currently exploring the calculated/historical method
                // locally — switching methods never deletes or modifies the
                // persisted override (only "Clear saved assumption" does),
                // so the saved value stays visible and manageable here even
                // though it isn't the method currently driving the DCF
                // output below.
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink/60 text-xs">
                    Saved for this company at {formatRatioAsPercent(savedCostOfDebtOverride)} — used
                    whenever User-Defined is selected, and by Research Integrity&apos;s automated
                    DCF audit, until it&apos;s changed or cleared. You&apos;re currently viewing the
                    calculated (historical) method locally; this doesn&apos;t affect the saved
                    value.
                  </p>
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={saveStatus === 'clearing'}
                    className="text-ink/60 shrink-0 text-xs hover:text-red-700 disabled:opacity-50"
                  >
                    {saveStatus === 'clearing' ? 'Clearing…' : 'Clear saved assumption'}
                  </button>
                </div>
              ) : statusView.mode === 'saved-matches' ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink/60 text-xs">
                    Saved for this company at {formatRatioAsPercent(savedCostOfDebtOverride)} —
                    every analyst viewing this page, and Research Integrity&apos;s automated DCF
                    audit, will use this value until it&apos;s changed or cleared.
                  </p>
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={saveStatus === 'clearing'}
                    className="text-ink/60 shrink-0 text-xs hover:text-red-700 disabled:opacity-50"
                  >
                    {saveStatus === 'clearing' ? 'Clearing…' : 'Clear saved assumption'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink/60 text-xs">
                    {statusView.mode === 'saved-diverged'
                      ? `Currently saved for this company: ${formatRatioAsPercent(savedCostOfDebtOverride)}. The value above is only being explored — it hasn't been saved.`
                      : "Not saved yet — the value above is only being explored here and won't affect Research Integrity's audit until you save it."}
                  </p>
                  <div className="flex shrink-0 items-center gap-3">
                    {statusView.mode === 'saved-diverged' && (
                      <button
                        type="button"
                        onClick={handleClear}
                        disabled={saveStatus === 'clearing' || saveStatus === 'saving'}
                        className="text-ink/60 text-xs hover:text-red-700 disabled:opacity-50"
                      >
                        Clear saved
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={
                        !isValidCostOfDebt ||
                        !sourceDraftCheck.ok ||
                        saveStatus === 'saving' ||
                        saveStatus === 'clearing'
                      }
                      className="bg-accent rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                      {saveStatus === 'saving'
                        ? 'Saving…'
                        : statusView.mode === 'saved-diverged'
                          ? 'Update saved assumption'
                          : 'Save assumption for this company'}
                    </button>
                  </div>
                </div>
              )}
              {savedCostOfDebtOverride !== null && (
                <p className="text-ink/60 mt-2 break-words text-xs">
                  {savedCostOfDebtSource
                    ? `Saved source: ${savedCostOfDebtSource}`
                    : 'No source was recorded with the saved assumption.'}
                </p>
              )}
              {(statusView.mode === 'unsaved' || statusView.mode === 'saved-diverged') && (
                <label className="mt-2 flex flex-col gap-1 text-xs">
                  <span className="text-ink/60">Source (recommended)</span>
                  <input
                    type="text"
                    autoComplete="off"
                    maxLength={MAX_SOURCE_INPUT_LENGTH}
                    aria-invalid={!sourceDraftCheck.ok}
                    placeholder="Where this rate comes from"
                    value={sourceDraft}
                    onChange={(event) => setSourceDraft(event.target.value)}
                    className="border-ink/15 text-ink focus:border-accent w-full rounded-lg border bg-white px-2 py-1.5 text-base outline-none sm:text-sm"
                  />
                  {!sourceDraftCheck.ok && (
                    <span role="alert" className="text-red-700">
                      {sourceDraftCheck.error}
                    </span>
                  )}
                  {sourceDraftCheck.ok && sourceDraftCheck.source === null && (
                    <span className="text-amber-700">
                      {statusView.mode === 'saved-diverged' && savedCostOfDebtSource
                        ? 'The saved source describes the saved rate, not this one — add a source for this rate so it can be traced.'
                        : 'No source recorded — add one so this assumption can be traced.'}
                    </span>
                  )}
                </label>
              )}
              {w.costOfDebtMethod === 'user' && !isValidCostOfDebt && (
                <p className="mt-2 text-xs text-red-700">
                  Enter a rate between 0% and 100% before saving.
                </p>
              )}
              {saveStatus === 'error' && saveError && (
                <p className="mt-2 text-xs text-red-700">{saveError}</p>
              )}
            </div>
          )}

          <p className="text-ink/60 mt-3 text-xs">
            Beta{' '}
            {assumptions.wacc.betaSource === 'estimate'
              ? 'was retrieved from Financial Modeling Prep'
              : 'is a user assumption'}
            {' — '}editing it always switches to a user assumption.
          </p>

          {(marketData.marketCapitalization === null || w.marketCapOverride != null) && (
            <div className="border-ink/10 mt-4 border-t pt-4">
              <NumberField
                label={
                  marketData.marketCapitalization === null
                    ? 'Market capitalization (not available from the data provider — enter it to unblock WACC)'
                    : 'Market capitalization (override)'
                }
                prefix="$"
                step={1_000_000}
                placeholder="Not entered"
                value={w.marketCapOverride ?? NaN}
                onChange={(value) =>
                  update({
                    marketCapOverride:
                      value > 0 || marketData.marketCapitalization !== null ? value : null,
                  })
                }
              />
            </div>
          )}
        </div>

        <div className="border-ink/10 bg-paper rounded-xl border p-4">
          <h3 className="text-ink text-sm font-semibold">Calculation</h3>
          <div
            className={`mt-2 rounded-lg border px-3 py-2 text-xs ${
              provenance.kind === 'analyst-assumption'
                ? 'border-violet-200 bg-violet-50 text-violet-900'
                : provenance.kind === 'calculated'
                  ? 'border-sky-200 bg-sky-50 text-sky-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <div className="font-medium">{provenance.headline}</div>
            {provenance.sourceLine && (
              <div className="mt-0.5 break-words opacity-80">{provenance.sourceLine}</div>
            )}
          </div>
          <div className="divide-ink/5 mt-2 divide-y">
            <OutputRow
              label="Risk-free rate"
              value={formatRatioAsPercent(wacc.riskFreeRate.value)}
              source={wacc.riskFreeRate.source}
              note={wacc.riskFreeRate.note}
            />
            <OutputRow
              label="Equity risk premium"
              value={formatRatioAsPercent(wacc.equityRiskPremium.value)}
              source={wacc.equityRiskPremium.source}
              note={wacc.equityRiskPremium.note}
            />
            <OutputRow
              label="Beta"
              value={wacc.beta.value.toFixed(2)}
              source={wacc.beta.source}
              note={wacc.beta.note}
            />
            <OutputRow
              label="Cost of equity"
              value={formatRatioAsPercent(wacc.costOfEquity.value)}
              source={wacc.costOfEquity.source}
              note={wacc.costOfEquity.note}
            />
            <OutputRow
              label="Pre-tax cost of debt"
              value={formatRatioAsPercent(wacc.preTaxCostOfDebt.value)}
              source={wacc.preTaxCostOfDebt.source}
              note={wacc.preTaxCostOfDebt.note ?? provenance.sourceLine ?? undefined}
              badgeLabel={
                wacc.preTaxCostOfDebt.source === 'user' ? 'Analyst assumption' : undefined
              }
              unavailable={wacc.preTaxCostOfDebt.value === null}
            />
            <OutputRow
              label="Effective tax rate"
              value={formatRatioAsPercent(wacc.effectiveTaxRate.value)}
              source={wacc.effectiveTaxRate.source}
              note={wacc.effectiveTaxRate.note}
            />
            <OutputRow
              label="After-tax cost of debt"
              value={formatRatioAsPercent(wacc.afterTaxCostOfDebt.value)}
              source={wacc.afterTaxCostOfDebt.source}
              note={wacc.afterTaxCostOfDebt.note}
              unavailable={wacc.afterTaxCostOfDebt.value === null}
            />
            <OutputRow
              label="Market capitalization"
              value={formatCompactCurrency(wacc.marketCapitalization.value)}
              source={wacc.marketCapitalization.source}
              note={wacc.marketCapitalization.note}
            />
            <OutputRow
              label="Total debt"
              value={formatCompactCurrency(wacc.totalDebt.value)}
              source={wacc.totalDebt.source}
              note={wacc.totalDebt.note}
            />
            <OutputRow
              label="Equity weight"
              value={formatRatioAsPercent(wacc.equityWeight.value)}
              source={wacc.equityWeight.source}
              note={wacc.equityWeight.note}
            />
            <OutputRow
              label="Debt weight"
              value={formatRatioAsPercent(wacc.debtWeight.value)}
              source={wacc.debtWeight.source}
              note={wacc.debtWeight.note}
            />
          </div>
          <div className="border-ink/10 mt-3 flex items-center justify-between border-t pt-3">
            <span className="text-ink text-sm font-semibold">WACC</span>
            <div className="flex items-center gap-2">
              <span className="text-ink text-lg font-semibold tabular-nums">
                {formatRatioAsPercent(wacc.wacc.value)}
              </span>
              <ProvenanceBadge
                source={wacc.wacc.source}
                note={wacc.wacc.note}
                unavailable={wacc.wacc.value === null}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
