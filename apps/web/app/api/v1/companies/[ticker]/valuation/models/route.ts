import { NextResponse } from 'next/server';
import { readJsonBody, withSignedInUser } from '@/lib/http/valuationModelRoutes';
import { createValuationModel, listValuationModels } from '@/lib/services/valuationModelService';
import { assertCanCreateSavedModel } from '@/lib/entitlements/savedModelLimit';

export const dynamic = 'force-dynamic';

/** GET /api/v1/companies/[ticker]/valuation/models
 * Saved DCF models for this company that the signed-in user can see: their
 * own, plus any shared with a workspace they belong to. */
export async function GET(_request: Request, { params }: { params: { ticker: string } }) {
  return withSignedInUser(async (user) =>
    NextResponse.json({ models: await listValuationModels(user.id, params.ticker) }),
  );
}

/** POST /api/v1/companies/[ticker]/valuation/models
 * { name, description?, workspaceId?, assumptions, scenarioDeltas?, note? }
 * Creates a model with version 1. Outputs are recomputed on the server. */
export async function POST(request: Request, { params }: { params: { ticker: string } }) {
  return withSignedInUser(async (user) => {
    const body = await readJsonBody(request);
    await assertCanCreateSavedModel(user);
    const { model, version } = await createValuationModel(user.id, params.ticker, {
      name: body.name,
      description: body.description,
      workspaceId: body.workspaceId,
      assumptions: body.assumptions,
      scenarioDeltas: body.scenarioDeltas,
      note: body.note,
    });
    return NextResponse.json({ model, version }, { status: 201 });
  });
}
