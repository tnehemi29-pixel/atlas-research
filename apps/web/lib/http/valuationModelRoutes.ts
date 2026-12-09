import { NextResponse } from 'next/server';
import type { User } from '@prisma/client';
import { requireUser, unauthorizedResponse, UnauthorizedError } from '@/lib/auth/requireUser';
import { WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import {
  InvalidValuationModelInputError,
  ValuationDataUnavailableError,
  ValuationModelForbiddenError,
  ValuationModelNotFoundError,
} from '@/lib/services/valuationModelService';

/** Shared plumbing for the saved-valuation-model API routes. */

export async function withSignedInUser(
  handler: (user: User) => Promise<NextResponse>,
): Promise<NextResponse> {
  let user: User;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) return unauthorizedResponse();
    throw error;
  }
  try {
    return await handler(user);
  } catch (error) {
    const mapped = valuationModelErrorResponse(error);
    if (mapped) return mapped;
    throw error;
  }
}

export function valuationModelErrorResponse(error: unknown): NextResponse | null {
  if (error instanceof InvalidValuationModelInputError)
    return NextResponse.json({ error: error.message }, { status: 400 });
  if (error instanceof ValuationModelForbiddenError)
    return NextResponse.json({ error: error.message }, { status: 403 });
  if (error instanceof ValuationModelNotFoundError || error instanceof WorkspaceNotFoundError)
    return NextResponse.json({ error: error.message }, { status: 404 });
  if (error instanceof ValuationDataUnavailableError)
    return NextResponse.json({ error: error.message }, { status: 503 });
  return null;
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new InvalidValuationModelInputError('Request body must be a JSON object.');
  return body as Record<string, unknown>;
}

export function parseVersionNumber(raw: string | null): number {
  const n = raw === null ? NaN : Number(raw);
  if (!Number.isInteger(n) || n < 1)
    throw new InvalidValuationModelInputError('Version must be a positive whole number.');
  return n;
}
