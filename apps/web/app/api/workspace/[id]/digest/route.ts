import { NextResponse } from 'next/server';
import type { DigestPeriod } from '@/lib/services/researchDigestService';
import { getResearchDigest } from '@/lib/services/researchDigestService';
import { mapWorkspaceServiceError } from '@/lib/workspace/errorMapping';
import { guardAiRoute } from '@/lib/security/sharedRateLimit';

export const dynamic = 'force-dynamic';

/** Unlike most GET routes in this app, this one runs a real (uncached)
 * Anthropic narrative call on every request — see researchDigestService.ts. */
export const maxDuration = 30;

const VALID_PERIODS: DigestPeriod[] = ['DAILY', 'WEEKLY'];

/** GET /api/workspace/[id]/digest?period=DAILY|WEEKLY
 * Rate-limited by user id — this route requires auth, and (unusually for a
 * GET) triggers a real AI narrative call on every request. */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const guard = await guardAiRoute('Too many digest requests. Please try again shortly.');
  if (!guard.ok) return guard.response;
  const user = guard.user;

  const period = new URL(request.url).searchParams.get('period') ?? 'WEEKLY';
  if (!VALID_PERIODS.includes(period as DigestPeriod))
    return NextResponse.json(
      { error: `period must be one of: ${VALID_PERIODS.join(', ')}` },
      { status: 400 },
    );

  try {
    const digest = await getResearchDigest(user.id, params.id, period as DigestPeriod);
    return NextResponse.json(digest);
  } catch (error) {
    const mapped = mapWorkspaceServiceError(error);
    if (mapped) return mapped;
    throw error;
  }
}
