import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/security/rateLimit';
import { feedbackInputSchema, recordFeedback } from '@/lib/retail/beta';

export const dynamic = 'force-dynamic';

/** POST /api/v1/retail/feedback — quick page feedback or the beta survey.
 * Only the fields in the schema are accepted; unknown fields are rejected. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  const limit = checkRateLimit('retail-feedback', user?.id ?? getClientIp(request), {
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);
  const parsed = feedbackInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Some answers were not in the expected form.' },
      { status: 400 },
    );
  }
  await recordFeedback(user?.id ?? null, parsed.data);
  return NextResponse.json({ ok: true }, { status: 201 });
}
