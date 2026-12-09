import { NextResponse } from 'next/server';
import { requireUser, unauthorizedResponse, UnauthorizedError } from '@/lib/auth/requireUser';
import {
  CompanyNotFoundError,
  InvalidCostOfDebtOverrideError,
  clearUserCostOfDebtOverride,
  normalizeCostOfDebtSource,
  saveUserCostOfDebtOverride,
} from '@/lib/services/valuationOverrideService';

export const dynamic = 'force-dynamic';

/**
 * Assumptions are per user (UserValuationAssumption). The company-wide
 * integrity snapshot is built from Atlas defaults plus only the legacy
 * shared value, so a user's own save no longer changes it and no snapshot
 * refresh is triggered here.
 */

/** PUT /api/v1/companies/[ticker]/valuation/cost-of-debt —
 * { costOfDebtOverride, costOfDebtOverrideSource? }
 * Saves the signed-in user's own explicit pre-tax cost-of-debt assumption for
 * this company (visible to that user only), with the free-text source the analyst gave for it. Only ever
 * writes exactly what was supplied — never a default rate or source. The
 * source is stored together with the rate (a rate saved without one clears
 * any earlier source) and is echoed back only when one was recorded. */
export async function PUT(request: Request, { params }: { params: { ticker: string } }) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) return unauthorizedResponse();
    throw error;
  }

  const body = await request.json().catch(() => null);

  try {
    const costOfDebtOverrideSource = normalizeCostOfDebtSource(body?.costOfDebtOverrideSource);
    const costOfDebtOverride = await saveUserCostOfDebtOverride(
      user.id,
      params.ticker,
      body?.costOfDebtOverride,
      costOfDebtOverrideSource,
    );
    return NextResponse.json({
      costOfDebtOverride,
      costOfDebtOverrideSource: costOfDebtOverrideSource ?? undefined,
    });
  } catch (error) {
    if (error instanceof InvalidCostOfDebtOverrideError)
      return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof CompanyNotFoundError)
      return NextResponse.json({ error: error.message }, { status: 404 });
    throw error;
  }
}

/** DELETE /api/v1/companies/[ticker]/valuation/cost-of-debt
 * Clears a previously saved override — and its source — restoring the
 * historical/blocked default behavior. */
export async function DELETE(_request: Request, { params }: { params: { ticker: string } }) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) return unauthorizedResponse();
    throw error;
  }

  try {
    await clearUserCostOfDebtOverride(user.id, params.ticker);
    return NextResponse.json({ costOfDebtOverride: null });
  } catch (error) {
    if (error instanceof CompanyNotFoundError)
      return NextResponse.json({ error: error.message }, { status: 404 });
    throw error;
  }
}
