import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { getCompanyIntegritySnapshot } from '@/lib/services/integritySnapshotService';

export const dynamic = 'force-dynamic';

/** GET /api/integrity/[ticker]?refresh=true — a company's current research
 * integrity snapshot, served from cache unless `refresh=true` forces a
 * fresh computation (spec section 19's company integrity panel). 404s for a
 * ticker Atlas has never seen — never silently creates one, unlike some
 * other company-scoped write paths in this codebase. Anyone can read it;
 * only signed-in users can force the (expensive) recompute. */
export async function GET(request: Request, { params }: { params: { ticker: string } }) {
  const company = await db.company.findUnique({
    where: { ticker: params.ticker.trim().toUpperCase() },
  });
  if (!company) return NextResponse.json({ error: 'Company not found.' }, { status: 404 });

  const refresh = new URL(request.url).searchParams.get('refresh') === 'true';
  if (refresh && !(await getCurrentUser()))
    return NextResponse.json({ error: 'Log in to refresh this check.' }, { status: 401 });
  const forceRefresh = refresh;
  const snapshot = await getCompanyIntegritySnapshot(company.id, { forceRefresh });
  return NextResponse.json({ ...snapshot, ticker: company.ticker, companyName: company.name });
}
