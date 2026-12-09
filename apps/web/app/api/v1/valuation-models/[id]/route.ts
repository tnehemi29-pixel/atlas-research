import { NextResponse } from 'next/server';
import { readJsonBody, withSignedInUser } from '@/lib/http/valuationModelRoutes';
import {
  deleteValuationModel,
  getValuationModel,
  updateValuationModelSharing,
} from '@/lib/services/valuationModelService';

export const dynamic = 'force-dynamic';

/** GET /api/v1/valuation-models/[id] — the model and its version history. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  return withSignedInUser(async (user) =>
    NextResponse.json(await getValuationModel(user.id, params.id)),
  );
}

/** PATCH /api/v1/valuation-models/[id] — { name?, description?, workspaceId? }
 * Owner only. workspaceId: null makes the model private again. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  return withSignedInUser(async (user) => {
    const body = await readJsonBody(request);
    const model = await updateValuationModelSharing(user.id, params.id, {
      name: body.name,
      description: body.description,
      workspaceId: body.workspaceId,
    });
    return NextResponse.json({ model });
  });
}

/** DELETE /api/v1/valuation-models/[id] — owner only; removes every version. */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  return withSignedInUser(async (user) => {
    await deleteValuationModel(user.id, params.id);
    return new NextResponse(null, { status: 204 });
  });
}
