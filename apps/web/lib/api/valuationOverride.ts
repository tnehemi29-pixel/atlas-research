import { ApiError } from './companies';

/**
 * Client-side fetchers for saving/clearing a company's manual cost-of-debt
 * assumption (rate + source) (lib/services/valuationOverrideService.ts,
 * app/api/v1/companies/[ticker]/valuation/cost-of-debt/route.ts).
 */

async function parseOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? fallbackMessage, response.status);
  }
  return (await response.json()) as T;
}

export interface SavedCostOfDebtAssumption {
  costOfDebtOverride: number;
  /** The source recorded with the rate, or null if none was supplied. */
  costOfDebtOverrideSource: string | null;
}

export async function saveCostOfDebtOverride(
  ticker: string,
  costOfDebtOverride: number,
  costOfDebtOverrideSource?: string | null,
): Promise<SavedCostOfDebtAssumption> {
  const response = await fetch(
    `/api/v1/companies/${encodeURIComponent(ticker)}/valuation/cost-of-debt`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ costOfDebtOverride, costOfDebtOverrideSource }),
    },
  );
  const result = await parseOrThrow<{
    costOfDebtOverride: number;
    costOfDebtOverrideSource?: string;
  }>(response, 'Failed to save the cost-of-debt assumption.');
  return {
    costOfDebtOverride: result.costOfDebtOverride,
    costOfDebtOverrideSource: result.costOfDebtOverrideSource ?? null,
  };
}

export async function clearCostOfDebtOverride(ticker: string): Promise<void> {
  const response = await fetch(
    `/api/v1/companies/${encodeURIComponent(ticker)}/valuation/cost-of-debt`,
    {
      method: 'DELETE',
    },
  );
  await parseOrThrow<{ costOfDebtOverride: null }>(
    response,
    'Failed to clear the saved cost-of-debt assumption.',
  );
}
