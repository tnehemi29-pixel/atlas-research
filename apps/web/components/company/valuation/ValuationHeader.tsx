import { SectionHeader, StatStrip } from '@/components/enterprise/ui';
import Link from 'next/link';
import type { CompanyOverview } from '@erp/types';
import type { DcfResult } from '@/lib/valuation/types';
import { formatPercent, formatPrice } from '@/lib/utils/format';

interface ValuationHeaderProps {
  overview: CompanyOverview;
  result: DcfResult;
}

export type ModelStatusTone = 'valid' | 'needs-input' | 'blocking';

export interface ModelStatusView {
  label: string;
  tone: ModelStatusTone;
}

/**
 * Distinguishes a genuinely broken/missing input from the one case where the
 * model just needs an analyst-supplied assumption (see
 * ValidationIssue.assumptionRequired's doc comment). Without this, the
 * "Model Status" badge showed the same alarming red "blocking issues" for
 * both, while ValidationIssues.tsx right below it already presents the
 * assumption-required case with calmer, blue "Analyst input needed" styling
 * — two different tones for the same fact on the same page. Extracted as a
 * plain function, same convention as WaccPanel.tsx's
 * resolveCostOfDebtStatusView, since this codebase has no React Testing
 * Library to exercise the rendered badge directly.
 */
export function resolveModelStatusView(result: DcfResult): ModelStatusView {
  if (result.isValid) return { label: 'Valid', tone: 'valid' };

  const errorIssues = result.issues.filter((i) => i.severity === 'ERROR');
  const onlyNeedsAnalystInput =
    errorIssues.length > 0 && errorIssues.every((i) => i.assumptionRequired);
  if (onlyNeedsAnalystInput) return { label: 'Needs analyst input', tone: 'needs-input' };

  return {
    label: `${errorIssues.length} blocking ${errorIssues.length === 1 ? 'issue' : 'issues'}`,
    tone: 'blocking',
  };
}

const MODEL_STATUS_TEXT_CLASS: Record<ModelStatusTone, string> = {
  valid: 'text-emerald-700',
  'needs-input': 'text-blue-700',
  blocking: 'text-red-700',
};

export function ValuationHeader({ overview, result }: ValuationHeaderProps) {
  const upsideValue = result.upsideDownside;
  const upsidePercent = upsideValue === null ? null : upsideValue * 100;
  const isPositive = upsidePercent !== null && upsidePercent >= 0;
  const modelStatus = resolveModelStatusView(result);

  return (
    <header>
      <SectionHeader
        title="DCF valuation"
        aside={
          <Link
            href={`/company/${overview.ticker}/valuation/methodology`}
            className="text-accent font-semibold hover:underline"
          >
            Methodology →
          </Link>
        }
      >
        An implied price is what the model works out to from the assumptions below. It is not a
        guaranteed return, a price target or investment advice.
      </SectionHeader>
      <StatStrip
        className="mt-5"
        items={[
          { label: 'Implied price', value: formatPrice(result.impliedSharePrice) },
          { label: 'Current price', value: formatPrice(overview.price) },
          {
            label: 'Upside or downside',
            value: formatPercent(upsidePercent),
            tone:
              upsidePercent === null ? undefined : isPositive ? 'text-emerald-700' : 'text-red-700',
          },
          {
            label: 'Model status',
            value: <span className="text-base">{modelStatus.label}</span>,
            tone: MODEL_STATUS_TEXT_CLASS[modelStatus.tone],
          },
        ]}
      />
    </header>
  );
}
