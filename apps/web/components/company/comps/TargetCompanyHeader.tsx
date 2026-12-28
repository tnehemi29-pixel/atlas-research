import Link from 'next/link';
import { SectionHeader, StatStrip } from '@/components/enterprise/ui';
import type { CompanyMultiples, CompanyValuationMetrics } from '@/lib/comps/types';
import { formatCompactCurrency, formatPrice, formatShares } from '@/lib/utils/format';

interface StatCardProps {
  label: string;
  value: string;
}

interface TargetCompanyHeaderProps {
  target: CompanyValuationMetrics;
  targetMultiples: CompanyMultiples;
}

export function TargetCompanyHeader({ target, targetMultiples }: TargetCompanyHeaderProps) {
  return (
    <header>
      <SectionHeader
        title="Comparable companies"
        aside={
          <Link
            href={`/company/${target.ticker}/comps/methodology`}
            className="text-accent font-semibold hover:underline"
          >
            Methodology →
          </Link>
        }
      >
        How the market prices similar businesses, and what that would imply for{' '}
        {target.name.replace(/\.$/, '')}.
      </SectionHeader>
      <StatStrip
        className="mt-5"
        items={[
          { label: 'Market capitalization', value: formatCompactCurrency(target.marketCap) },
          {
            label: 'Enterprise value',
            value: formatCompactCurrency(targetMultiples.enterpriseValue),
          },
          { label: 'Revenue', value: formatCompactCurrency(target.revenue) },
          { label: 'EBITDA', value: formatCompactCurrency(target.ebitda) },
          { label: 'EBIT', value: formatCompactCurrency(target.ebit) },
          { label: 'Net income', value: formatCompactCurrency(target.netIncome) },
          { label: 'Current price', value: formatPrice(target.price) },
          {
            label: 'Diluted shares',
            value: formatShares(target.dilutedSharesOutstanding),
          },
        ]}
      />
    </header>
  );
}
