import Link from 'next/link';
import { Suspense } from 'react';
import { GuestLinks, GuestLinksView } from './GuestLinks';
import { getCurrentUser } from '@/lib/auth/session';
import { EnterpriseNav } from './EnterpriseNav';
import { GuestCompanyBar } from './GuestCompanyBar';

/** The persistent top-level shell nav — distinct from CompanyNav.tsx, which
 * only appears within a single company's research pages. Reads the session
 * via a Server Component (getCurrentUser touches next/headers' cookies(),
 * read-only here) so every page gets the correct logged-in/out chrome with
 * no client-side flash. */
export async function AppNav() {
  const user = await getCurrentUser();
  if (user) return <EnterpriseNav userLabel={user.name ?? user.email} />;

  return (
    <header className="border-ink/10 bg-paper border-b">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-3">
        <Link href="/" className="text-ink shrink-0 font-serif text-lg font-semibold">
          Atlas Research
        </Link>
        <GuestCompanyBar />
        <div className="flex shrink-0 items-center gap-3">
          <Suspense fallback={<GuestLinksView />}>
            <GuestLinks />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
