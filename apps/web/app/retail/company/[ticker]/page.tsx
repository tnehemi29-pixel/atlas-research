import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { runRetailScenarios, scenarioRange } from '@/lib/retail/scenarios';
import { Card, CardTitle, EmptyState, SourceNote, UpsidePill } from '@/components/retail/ui';
import { ValuationRangeBar } from '@/components/retail/ValuationRangeBar';
import { MetricsGrid } from '@/components/retail/MetricsGrid';
import { RiskList } from '@/components/retail/RiskList';
import { ModelIssues } from '@/components/retail/ModelIssues';

export const dynamic = 'force-dynamic';

export default async function RetailOverviewPage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status !== 'ok') return null; // the layout renders the not-found / unavailable state
  const data = result.data;
  const ticker = data.overview.ticker;

  if (data.historicals.length === 0) {
    return (
      <EmptyState title="No annual filings found">
        Atlas could not find annual financial statements for {ticker} in SEC EDGAR, so there is
        nothing to analyze yet.
      </EmptyState>
    );
  }

  const scenarios = runRetailScenarios(data);
  const range = scenarioRange(scenarios);
  const base = scenarios.base;
  const headline = data.metrics.slice(0, 8);
  const topRisks = data.risks.filter((r) => r.severity !== 'info').slice(0, 3);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle
          tip="intrinsicValue"
          aside={
            <Link
              href={`/retail/company/${ticker}/valuation`}
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              Open valuation
            </Link>
          }
        >
          Estimated value per share
        </CardTitle>
        {range ? (
          <>
            <div className="flex flex-wrap items-baseline gap-3">
              <p className="text-3xl font-semibold tabular-nums">${range.base.toFixed(2)}</p>
              <UpsidePill value={base.upsideDownside} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Base case from a discounted cash flow model. The range shows bear and bull cases.
            </p>
            <ValuationRangeBar range={range} price={data.overview.price} />
            <SourceNote>
              Default assumptions from {ticker}&apos;s filed history. Discount rate{' '}
              {base.wacc.wacc.value !== null ? `${(base.wacc.wacc.value * 100).toFixed(1)}%` : '—'},
              long-run growth{' '}
              {(data.assumptions.terminalValue.perpetuityGrowthRate * 100).toFixed(1)}%,{' '}
              {data.assumptions.forecastYears}-year forecast. Change them on the Valuation tab.
            </SourceNote>
          </>
        ) : data.quoteMissing ? (
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-medium">This valuation needs a share price.</p>
            <p className="mt-1 text-slate-600">
              The discount rate depends on the company&apos;s market value, and no market-data
              source is connected yet. Enter today&apos;s share price on the{' '}
              <Link
                href={`/retail/company/${ticker}/valuation`}
                className="font-medium text-emerald-700 underline"
              >
                Valuation tab
              </Link>{' '}
              to run the model.
            </p>
          </div>
        ) : (
          <ModelIssues
            title="A valuation can’t be produced with the data available."
            issues={base.issues.filter((i) => i.severity === 'ERROR')}
          />
        )}
        {data.fitIssues.length > 0 && (
          <div className="mt-4">
            <ModelIssues title="Read with care" issues={data.fitIssues} />
          </div>
        )}
      </Card>

      <Card>
        <CardTitle
          aside={
            <Link
              href={`/retail/company/${ticker}/risks`}
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              All risks
            </Link>
          }
        >
          What to watch
        </CardTitle>
        {topRisks.length > 0 ? (
          <RiskList risks={topRisks} />
        ) : (
          <p className="text-sm text-slate-600">
            None of Atlas&apos;s rule-based checks fired on the latest filings. That is not the same
            as no risk.
          </p>
        )}
        <Link
          href={`/retail/company/${ticker}/believe`}
          className="mt-5 block rounded-xl bg-emerald-900 p-4 text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <span className="block font-medium">
            What do you have to believe at today&apos;s price?{' '}
            <span aria-hidden className="text-emerald-300">
              →
            </span>
          </span>
        </Link>
      </Card>

      <Card className="lg:col-span-3">
        <CardTitle
          aside={
            <Link
              href={`/retail/company/${ticker}/financials`}
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              Charts and history
            </Link>
          }
        >
          Key numbers
        </CardTitle>
        <MetricsGrid metrics={headline} />
      </Card>
    </div>
  );
}
