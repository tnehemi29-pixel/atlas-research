'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { CompanyFinancialsResponse, CompanyOverview } from '@erp/types';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { EmptyPanel } from '@/components/enterprise/ui';
import { buildMarketData } from '@/lib/valuation/marketData';
import { computeHistoricalAverages } from '@/lib/valuation/historicalAverages';
import { buildDefaultAssumptions, runDcf } from '@/lib/valuation/engine';
import { buildSensitivityGrid } from '@/lib/valuation/sensitivity';
import {
  DEFAULT_BEAR_DELTAS,
  DEFAULT_BULL_DELTAS,
  type ScenarioDeltas,
} from '@/lib/valuation/scenarios';
import type { DcfAssumptions } from '@/lib/valuation/types';
import { needsCostOfDebtAssumption } from '@/lib/valuation/costOfDebtAssumption';
import { assessDcfFit } from '@/lib/valuation/sectorFit';
import { withSavedCostOfDebt } from '@/lib/valuation/userAssumptions';
import { formatMultiple, formatRatioAsPercent } from '@/lib/utils/format';
import { clearCostOfDebtOverride, saveCostOfDebtOverride } from '@/lib/api/valuationOverride';
import { ValuationHeader } from './ValuationHeader';
import { ValidationIssues } from './ValidationIssues';
import { StaleFinancialDataWarning } from './StaleFinancialDataWarning';
import { HistoricalPerformanceTable } from './HistoricalPerformanceTable';
import { ForecastAssumptionsPanel } from './ForecastAssumptionsPanel';
import { WaccPanel } from './WaccPanel';
import { DcfOutputTable } from './DcfOutputTable';
import { ScenarioPanel } from './ScenarioPanel';
import { SensitivityTable } from './SensitivityTable';
import { ValuationCharts } from './charts/ValuationCharts';
import { SavedModelsPanel } from './SavedModelsPanel';

interface DcfWorkspaceProps {
  ticker: string;
  overview: CompanyOverview;
  financials: CompanyFinancialsResponse;
  /** The viewer's saved manual cost-of-debt assumption (null if none). For a
   * signed-in user this is their own value; otherwise, or if they never
   * saved or cleared one, a legacy value saved before assumptions were
   * per-user (see savedCostOfDebtScope). Only seeds the initial WACC
   * assumptions; never affects buildDefaultAssumptions() or other callers. */
  savedCostOfDebtOverride: number | null;
  /** The analyst-provided source saved with that assumption, if one was recorded. */
  savedCostOfDebtSource: string | null;
  /** 'user' for the viewer's own value, 'legacyShared' for the old company-wide one. */
  savedCostOfDebtScope: 'user' | 'legacyShared' | null;
  signedIn: boolean;
}

export function DcfWorkspace({
  ticker,
  overview,
  financials,
  savedCostOfDebtOverride,
  savedCostOfDebtSource,
  savedCostOfDebtScope,
  signedIn,
}: DcfWorkspaceProps) {
  const historicals = useMemo(() => deriveHistoricalYears(financials.periods), [financials]);
  const marketData = useMemo(
    () => buildMarketData(overview, financials.periods),
    [overview, financials],
  );
  const averages = useMemo(() => computeHistoricalAverages(historicals), [historicals]);
  const fitIssues = useMemo(
    () => assessDcfFit(overview, financials.periods),
    [overview, financials],
  );

  const [assumptions, setAssumptions] = useState<DcfAssumptions>(() =>
    withSavedCostOfDebt(buildDefaultAssumptions(marketData), savedCostOfDebtOverride),
  );
  const [bearDeltas, setBearDeltas] = useState<ScenarioDeltas>(DEFAULT_BEAR_DELTAS);
  const [bullDeltas, setBullDeltas] = useState<ScenarioDeltas>(DEFAULT_BULL_DELTAS);
  const [savedOverride, setSavedOverride] = useState<number | null>(savedCostOfDebtOverride);
  const [savedSource, setSavedSource] = useState<string | null>(savedCostOfDebtSource);
  const [savedScope, setSavedScope] = useState(savedCostOfDebtScope);

  async function handleSaveCostOfDebtOverride(value: number, source: string | null) {
    const saved = await saveCostOfDebtOverride(ticker, value, source);
    setSavedOverride(saved.costOfDebtOverride);
    setSavedSource(saved.costOfDebtOverrideSource);
    setSavedScope('user');
    // Feeds the saved assumption into the existing WACC/DCF calculation the
    // same way the initial page load does for a previously saved one.
    setAssumptions((prev) => ({
      ...prev,
      wacc: { ...prev.wacc, costOfDebtMethod: 'user', costOfDebtUser: saved.costOfDebtOverride },
    }));
  }

  async function handleClearCostOfDebtOverride() {
    await clearCostOfDebtOverride(ticker);
    setSavedOverride(null);
    setSavedSource(null);
    setSavedScope(null);
  }

  const result = useMemo(
    () => runDcf({ historicals, marketData, assumptions }),
    [historicals, marketData, assumptions],
  );
  const bearResult = useMemo(
    () => runDcf({ historicals, marketData, assumptions, scenarioDeltas: bearDeltas }),
    [historicals, marketData, assumptions, bearDeltas],
  );
  const bullResult = useMemo(
    () => runDcf({ historicals, marketData, assumptions, scenarioDeltas: bullDeltas }),
    [historicals, marketData, assumptions, bullDeltas],
  );

  const baseWacc = result.wacc.wacc.value;
  const isExitMultiple = assumptions.terminalValue.method === 'exitMultiple';

  const sensitivityGrid = useMemo(() => {
    if (baseWacc === null) return null;
    const baseRow = isExitMultiple
      ? assumptions.terminalValue.exitMultiple
      : assumptions.terminalValue.perpetuityGrowthRate;

    return buildSensitivityGrid({
      rowLabel: isExitMultiple ? 'Exit Multiple' : 'Terminal Growth',
      columnLabel: 'WACC',
      baseRow,
      baseColumn: baseWacc,
      rowStepCount: 2,
      rowStep: isExitMultiple ? 1 : 0.005,
      columnStepCount: 2,
      columnStep: 0.0075,
      recompute: (rowValue, waccValue) => {
        const cellAssumptions: DcfAssumptions = isExitMultiple
          ? {
              ...assumptions,
              terminalValue: { ...assumptions.terminalValue, exitMultiple: rowValue },
            }
          : {
              ...assumptions,
              terminalValue: { ...assumptions.terminalValue, perpetuityGrowthRate: rowValue },
            };
        return runDcf({
          historicals,
          marketData,
          assumptions: cellAssumptions,
          waccOverride: waccValue,
        }).impliedSharePrice;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historicals, marketData, assumptions, baseWacc, isExitMultiple]);

  const hasValue = [bearResult, result, bullResult].some((r) => r.impliedSharePrice !== null);

  return (
    <main className="mx-auto max-w-6xl px-6 pb-16 pt-8">
      <ValuationHeader overview={overview} result={result} />
      <ValidationIssues issues={[...fitIssues, ...result.issues]} />
      <StaleFinancialDataWarning stale={financials.stale} dataAsOf={financials.dataAsOf} />

      <HistoricalPerformanceTable historicals={historicals} />

      <ForecastAssumptionsPanel
        assumptions={assumptions}
        onChange={setAssumptions}
        averages={averages}
      />

      {savedScope === 'legacyShared' && savedOverride !== null && (
        <p className="border-ink/10 bg-paper text-ink/60 mt-6 rounded-md border px-3 py-2 text-xs">
          The saved cost of debt below was entered before assumptions became private to each user.
          {signedIn
            ? ' Save or clear it to make your own choice; that only affects your view.'
            : ' Sign in to set your own.'}
        </p>
      )}

      <WaccPanel
        assumptions={assumptions}
        onChange={setAssumptions}
        wacc={result.wacc}
        marketData={marketData}
        savedCostOfDebtOverride={savedOverride}
        savedCostOfDebtSource={savedSource}
        needsCostOfDebtAssumption={needsCostOfDebtAssumption(result.issues)}
        onSaveCostOfDebtOverride={handleSaveCostOfDebtOverride}
        onClearCostOfDebtOverride={handleClearCostOfDebtOverride}
      />

      <DcfOutputTable
        assumptions={assumptions}
        onChange={setAssumptions}
        result={result}
        marketData={marketData}
      />

      <SavedModelsPanel
        ticker={ticker}
        signedIn={signedIn}
        assumptions={assumptions}
        onLoadAssumptions={setAssumptions}
      />

      {!hasValue ? (
        <div className="mt-8">
          <EmptyPanel title="Scenarios, sensitivity and charts are waiting on a value">
            The model needs the inputs listed at the top of this page. Fill them in above and the
            bear, base and bull cases appear here.
          </EmptyPanel>
        </div>
      ) : (
        <>
          <ScenarioPanel
            base={result}
            bear={bearResult}
            bull={bullResult}
            bearDeltas={bearDeltas}
            bullDeltas={bullDeltas}
            onChangeBearDeltas={setBearDeltas}
            onChangeBullDeltas={setBullDeltas}
          />

          <section className="mt-8">
            <h2 className="text-ink font-serif text-xl font-semibold">Sensitivity analysis</h2>
            <p className="text-ink/60 mt-1 text-xs">
              Implied share price at each combination of WACC and{' '}
              {isExitMultiple
                ? 'the exit EV/EBITDA multiple'
                : 'the long-term (terminal) growth rate'}
              , holding every other assumption at its current value. The range is centered on the
              current base case, not a fixed absolute range, and the base-case cell is outlined.
            </p>
            {sensitivityGrid ? (
              <div className="mt-3">
                <SensitivityTable
                  grid={sensitivityGrid}
                  currentPrice={result.currentSharePrice}
                  formatRowValue={isExitMultiple ? formatMultiple : formatRatioAsPercent}
                  formatColumnValue={formatRatioAsPercent}
                />
              </div>
            ) : (
              <div className="border-ink/10 bg-paper text-ink/60 mt-3 rounded-xl border p-6 text-center text-sm">
                WACC couldn&apos;t be resolved — sensitivity analysis needs a valid discount rate
                first.
              </div>
            )}
          </section>

          <ValuationCharts
            historicals={historicals}
            forecast={result.forecast}
            sensitivityGrid={sensitivityGrid}
            currentPrice={result.currentSharePrice}
            scenarios={{ bear: bearResult, base: result, bull: bullResult }}
          />
        </>
      )}
    </main>
  );
}
