import type { DcfAssumptions } from '@/lib/valuation/types';
import type { ScenarioDeltas } from '@/lib/valuation/scenarios';
import type { ValuationOutputsSnapshot } from '@/lib/valuation/snapshot';
import type { AssumptionChange } from '@/lib/valuation/assumptionsDiff';
import { ApiError } from './companies';

/** Client-side fetchers for saved, versioned DCF models
 * (lib/services/valuationModelService.ts). */

async function parseOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? fallbackMessage, response.status);
  }
  return (await response.json()) as T;
}

export interface SavedModelSummary {
  id: string;
  name: string;
  description: string | null;
  isOwner: boolean;
  canWrite: boolean;
  workspaceId: string | null;
  workspaceName: string | null;
  latestVersion: number;
  updatedAt: string;
}

export interface SavedModelVersionSummary {
  id: string;
  version: number;
  note: string | null;
  createdAt: string;
  createdByEmail: string;
  outputsSnapshot: ValuationOutputsSnapshot;
}

export interface SavedModelVersion {
  version: number;
  note: string | null;
  assumptions: DcfAssumptions;
  scenarioDeltas: ScenarioDeltas | null;
  outputsSnapshot: ValuationOutputsSnapshot;
}

const json = { 'Content-Type': 'application/json' };

export async function listSavedModels(ticker: string): Promise<SavedModelSummary[]> {
  const res = await fetch(`/api/v1/companies/${encodeURIComponent(ticker)}/valuation/models`);
  return (await parseOrThrow<{ models: SavedModelSummary[] }>(res, 'Failed to load saved models.'))
    .models;
}

export async function createSavedModel(
  ticker: string,
  input: { name: string; note?: string; assumptions: DcfAssumptions },
): Promise<{ model: { id: string } }> {
  const res = await fetch(`/api/v1/companies/${encodeURIComponent(ticker)}/valuation/models`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify(input),
  });
  return parseOrThrow(res, 'Failed to save the model.');
}

export async function saveModelVersion(
  modelId: string,
  input: { note?: string; assumptions: DcfAssumptions },
): Promise<{ version: { version: number } }> {
  const res = await fetch(`/api/v1/valuation-models/${encodeURIComponent(modelId)}/versions`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify(input),
  });
  return parseOrThrow(res, 'Failed to save a new version.');
}

export async function getSavedModel(
  modelId: string,
): Promise<{ versions: SavedModelVersionSummary[]; canWrite: boolean; isOwner: boolean }> {
  const res = await fetch(`/api/v1/valuation-models/${encodeURIComponent(modelId)}`);
  return parseOrThrow(res, 'Failed to load the model.');
}

export async function getSavedModelVersion(
  modelId: string,
  version: number,
): Promise<SavedModelVersion> {
  const res = await fetch(
    `/api/v1/valuation-models/${encodeURIComponent(modelId)}/versions/${version}`,
  );
  return (await parseOrThrow<{ version: SavedModelVersion }>(res, 'Failed to load the version.'))
    .version;
}

export async function compareSavedModelVersions(
  modelId: string,
  from: number,
  to: number,
): Promise<{ assumptionChanges: AssumptionChange[]; outputChanges: AssumptionChange[] }> {
  const res = await fetch(
    `/api/v1/valuation-models/${encodeURIComponent(modelId)}/compare?from=${from}&to=${to}`,
  );
  return parseOrThrow(res, 'Failed to compare versions.');
}

export async function deleteSavedModel(modelId: string): Promise<void> {
  const res = await fetch(`/api/v1/valuation-models/${encodeURIComponent(modelId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) await parseOrThrow(res, 'Failed to delete the model.');
}
