import { NextResponse } from 'next/server';
import { parseVersionNumber, withSignedInUser } from '@/lib/http/valuationModelRoutes';
import { getValuationModelVersion } from '@/lib/services/valuationModelService';

export const dynamic = 'force-dynamic';

/** GET /api/v1/valuation-models/[id]/versions/[version] — one saved version in full. */
export async function GET(
  _request: Request,
  { params }: { params: { id: string; version: string } },
) {
  return withSignedInUser(async (user) =>
    NextResponse.json({
      version: await getValuationModelVersion(
        user.id,
        params.id,
        parseVersionNumber(params.version),
      ),
    }),
  );
}
