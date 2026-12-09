import Link from 'next/link';
import { displayCompanyName } from '@/lib/retail/displayName';
import { getCurrentUser } from '@/lib/auth/session';
import { listOwnedValuationModels } from '@/lib/services/valuationModelService';
import { getRetailEntitlements } from '@/lib/entitlements';
import { EmptyState } from '@/components/retail/ui';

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
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My models</h1>
          <p className="mt-1 text-slate-600">Valuations you saved. Only you can see them.</p>
        </div>
        {limit !== null && (
          <p className="text-sm text-slate-500">
            {models.length} of {limit} saved during the beta
          </p>
        )}
      </header>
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
                <p className="text-xs font-semibold text-emerald-700">
                  {m.ticker}{' '}
                  <span className="font-normal text-slate-500">
                    · {displayCompanyName(m.companyName)}
                  </span>
                </p>
                <p className="mt-1 font-medium">{m.name}</p>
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
