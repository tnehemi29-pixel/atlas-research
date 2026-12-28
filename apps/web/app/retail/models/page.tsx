import Link from 'next/link';
import { displayCompanyName } from '@/lib/retail/displayName';
import { getCurrentUser } from '@/lib/auth/session';
import { listOwnedValuationModels } from '@/lib/services/valuationModelService';
import { getRetailEntitlements } from '@/lib/entitlements';
import { EmptyState, RetailBand } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My models · Atlas Retail' };

export default async function MyModelsPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        title="Sign in to see your saved models"
        action={{ href: '/login?next=/retail/models', label: 'Sign in' }}
      >
        Saved models are private to your account.
      </EmptyState>
    );
  }
  const models = await listOwnedValuationModels(user.id);
  const limit = getRetailEntitlements(user).maxSavedModels;

  return (
    <div className="space-y-6">
      <RetailBand
        title="My models"
        aside={
          limit !== null && (
            <p className="text-sm tabular-nums text-emerald-100">
              {models.length} of {limit} saved during the beta
            </p>
          )
        }
      >
        Valuations you saved. Only you can see them.
      </RetailBand>
      {models.length === 0 ? (
        <EmptyState
          title="No saved models yet"
          action={{ href: '/retail/explore', label: 'Find a company' }}
        >
          Open a company&apos;s Valuation tab, adjust the assumptions, and press Save.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {models.map((m) => (
            <li key={m.id}>
              <Link
                href={`/retail/company/${m.ticker}/valuation?model=${m.id}`}
                className="block h-full rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-600"
              >
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
                  {m.name}
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                    {m.ticker}
                  </span>
                </p>
                <p className="mt-1 text-sm text-slate-600">{displayCompanyName(m.companyName)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Version {m.latestVersion} · updated {m.updatedAt.toLocaleDateString('en-US')}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
