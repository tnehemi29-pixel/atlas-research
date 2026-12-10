import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/security/rateLimit';
import { eventInputSchema, recordEvent } from '@/lib/retail/beta';

export const dynamic = 'force-dynamic';

/** POST /api/v1/retail/events { event, ticker? } — one of a fixed list of
 * beta usage events. The IP is used only for the in-memory rate limit and
 * is never stored. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  const limit = checkRateLimit('retail-events', user?.id ?? getClientIp(request), {
    limit: 240,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);
  const parsed = eventInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Unknown event.' }, { status: 400 });
  await recordEvent(user?.id ?? null, parsed.data);
  return new NextResponse(null, { status: 204 });
}
