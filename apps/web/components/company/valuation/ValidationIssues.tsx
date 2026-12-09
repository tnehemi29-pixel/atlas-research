import type { ValidationIssue } from '@/lib/valuation/types';
import { COST_OF_DEBT_INPUT_ANCHOR } from './CostOfDebtAssumptionCard';

export function ValidationIssues({ issues }: { issues: ValidationIssue[] }) {
  if (issues.length === 0) return null;

  // "Assumption required" issues are still blocking (WACC genuinely can't
  // resolve without them) but are real company data hitting a known,
  // expected gap — not a sign that something is broken — so they get their
  // own, less alarming presentation instead of being lumped in with genuine
  // data-quality errors under "the model cannot resolve." The only issue that
  // carries this flag today is the missing-cost-of-debt case, so the copy
  // below is specific to it (the issue's own message, used by Research
  // Integrity, is unchanged).
  const errors = issues.filter((issue) => issue.severity === 'ERROR' && !issue.assumptionRequired);
  const assumptionIssues = issues.filter(
    (issue) => issue.severity === 'ERROR' && issue.assumptionRequired,
  );
  const warnings = issues.filter((issue) => issue.severity === 'WARNING');

  return (
    <div className="mt-4 space-y-2">
      {errors.length > 0 && (
        <div
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          <div className="font-semibold">
            The model cannot resolve — fix these before trusting any output:
          </div>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {errors.map((issue) => (
              <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}
      {assumptionIssues.length > 0 && (
        <div
          className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"
          role="status"
        >
          <div className="font-semibold">One assumption needed</div>
          <p className="mt-1">
            Atlas couldn&apos;t calculate a historical cost of debt because interest expense is not
            separately reported in the latest filing. Enter a sourced pre-tax cost-of-debt
            assumption to complete WACC, and with it the DCF valuation.{' '}
            <a
              href={`#${COST_OF_DEBT_INPUT_ANCHOR}`}
              className="text-accent font-medium hover:underline"
            >
              Go to the input ↓
            </a>
          </p>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <div className="font-semibold">Worth checking:</div>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {warnings.map((issue) => (
              <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
