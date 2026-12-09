import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { WhatYouHaveToBelieve } from '@/components/retail/WhatYouHaveToBelieve';
import { ModelIssues } from '@/components/retail/ModelIssues';
import { EmptyState } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';

export default async function BelievePage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status !== 'ok') return null;
  const data = result.data;
  if (data.historicals.length === 0) {
    return (
      <EmptyState title="No annual filings found">
        This needs at least one year of filed results.
      </EmptyState>
    );
  }
  return (
    <div className="space-y-4">
      {data.fitIssues.length > 0 && <ModelIssues title="Read with care" issues={data.fitIssues} />}
      <WhatYouHaveToBelieve
        ticker={data.overview.ticker}
        historicals={data.historicals}
        marketData={data.marketData}
        assumptions={{
          ...data.assumptions,
          terminalValue: { ...data.assumptions.terminalValue, method: 'perpetuityGrowth' },
        }}
      />
    </div>
  );
}
