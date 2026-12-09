import { NextResponse } from 'next/server';
import { readJsonBody, withSignedInUser } from '@/lib/http/valuationModelRoutes';
import { saveValuationModelVersion } from '@/lib/services/valuationModelService';

export const dynamic = 'force-dynamic';

/** POST /api/v1/valuation-models/[id]/versions — { assumptions, scenarioDeltas?, note? }
 * Appends a new version. Earlier versions are never changed. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  return withSignedInUser(async (user) => {
    const body = await readJsonBody(request);
    const version = await saveValuationModelVersion(user.id, params.id, {
      assumptions: body.assumptions,
      scenarioDeltas: body.scenarioDeltas,
      note: body.note,
    });
    return NextResponse.json({ version }, { status: 201 });
  });
}
