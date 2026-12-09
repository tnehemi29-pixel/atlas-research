import { NextResponse } from 'next/server';
import { parseVersionNumber, withSignedInUser } from '@/lib/http/valuationModelRoutes';
import { compareValuationModelVersions } from '@/lib/services/valuationModelService';

export const dynamic = 'force-dynamic';

/** GET /api/v1/valuation-models/[id]/compare?from=1&to=2
 * Lists every assumption and output that differs between two versions. */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  return withSignedInUser(async (user) => {
    const url = new URL(request.url);
    const from = parseVersionNumber(url.searchParams.get('from'));
    const to = parseVersionNumber(url.searchParams.get('to'));
    return NextResponse.json(await compareValuationModelVersions(user.id, params.id, from, to));
  });
}
