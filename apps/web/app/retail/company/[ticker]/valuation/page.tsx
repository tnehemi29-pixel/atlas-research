import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { loadModelForCompany } from '@/lib/services/valuationModelService';
import { getRetailEntitlements } from '@/lib/entitlements';
import { RetailValuation } from '@/components/retail/RetailValuation';
import { ModelIssues } from '@/components/retail/ModelIssues';
import { EmptyState } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';

interface Props {
  params: { ticker: string };
  searchParams: { model?: string };
}

export default async function RetailValuationPage({ params, searchParams }: Props) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status !== 'ok') return null;
  const data = result.data;
  if (data.historicals.length === 0) {
    return (
      <EmptyState title="No annual filings found">
        A valuation needs at least one year of filed results.
      </EmptyState>
    );
  }

  const loaded =
    user && searchParams.model
      ? await loadModelForCompany(user.id, searchParams.model, data.overview.ticker)
      : null;
  const entitlements = getRetailEntitlements(user);

  return (
    <div className="space-y-4">
      {searchParams.model && !loaded && user && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          That saved model wasn&apos;t found for this company. Showing the default assumptions
          instead.
        </p>
      )}
      {data.fitIssues.length > 0 && <ModelIssues title="Read with care" issues={data.fitIssues} />}
      <RetailValuation
        ticker={data.overview.ticker}
        historicals={data.historicals}
        marketData={data.marketData}
        startingAssumptions={loaded?.assumptions ?? data.assumptions}
        loadedModel={
          loaded
            ? {
                id: loaded.id,
                name: loaded.name,
                version: loaded.version,
                canWrite: loaded.canWrite,
              }
            : null
        }
        signedIn={Boolean(user)}
        canSave={entitlements.features.savedModels}
      />
    </div>
  );
}
