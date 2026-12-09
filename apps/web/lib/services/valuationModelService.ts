import { Prisma, type ValuationModel, type ValuationModelVersion } from '@prisma/client';
import { db, withRetry } from '@/lib/db';
import { getCompanyOverview } from '@/lib/services/companyService';
import { getFinancials } from '@/lib/services/financialDataService';
import { requireWorkspaceMember } from '@/lib/services/workspaceService';
import { canCreateOrEditResearch } from '@/lib/workspace/permissions';
import { dcfAssumptionsSchema, scenarioDeltasSchema } from '@/lib/valuation/assumptionsSchema';
import { buildValuationSnapshot } from '@/lib/valuation/snapshot';
import { diffAssumptions, type AssumptionChange } from '@/lib/valuation/assumptionsDiff';
import type { DcfAssumptions } from '@/lib/valuation/types';
import type { ScenarioDeltas } from '@/lib/valuation/scenarios';

/**
 * Saved, versioned DCF models.
 *
 * Access rules:
 *  - The owner can read, save versions, share and delete.
 *  - If the model is shared with a workspace, every member can read it and
 *    ANALYST and above can save new versions. Only the owner deletes or
 *    changes sharing.
 *  - Anyone else gets "not found" (never a hint that the model exists).
 *
 * Versions are append-only. Each stores the assumptions the user submitted
 * (validated) plus inputs/outputs recomputed here on the server from the
 * stored financial data at save time.
 */

export class ValuationModelNotFoundError extends Error {
  constructor(message = 'Valuation model not found.') {
    super(message);
    this.name = 'ValuationModelNotFoundError';
  }
}

export class ValuationModelForbiddenError extends Error {
  constructor(message = 'You do not have permission to change this valuation model.') {
    super(message);
    this.name = 'ValuationModelForbiddenError';
  }
}

export class InvalidValuationModelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidValuationModelInputError';
  }
}

export class ValuationDataUnavailableError extends Error {
  constructor(message = 'Financial data for this company is not available right now.') {
    super(message);
    this.name = 'ValuationDataUnavailableError';
  }
}

const MAX_NAME_LENGTH = 120;
const MAX_TEXT_LENGTH = 2000;

function parseName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new InvalidValuationModelInputError('name is required.');
  if (name.length > MAX_NAME_LENGTH)
    throw new InvalidValuationModelInputError(
      `name must be at most ${MAX_NAME_LENGTH} characters.`,
    );
  return name;
}

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string')
    throw new InvalidValuationModelInputError(`${field} must be text.`);
  const text = value.trim();
  if (text.length > MAX_TEXT_LENGTH)
    throw new InvalidValuationModelInputError(
      `${field} must be at most ${MAX_TEXT_LENGTH} characters.`,
    );
  return text || null;
}

function parseAssumptions(value: unknown): DcfAssumptions {
  const parsed = dcfAssumptionsSchema.safeParse(value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new InvalidValuationModelInputError(
      `Invalid assumptions${first ? ` at ${first.path.join('.') || '(root)'}: ${first.message}` : ''}.`,
    );
  }
  return parsed.data;
}

function parseDeltas(value: unknown): ScenarioDeltas | null {
  if (value === undefined || value === null) return null;
  const parsed = scenarioDeltasSchema.safeParse(value);
  if (!parsed.success) throw new InvalidValuationModelInputError('Invalid scenario deltas.');
  return parsed.data;
}

async function resolveCompanyId(rawTicker: string): Promise<{ id: string; ticker: string }> {
  const ticker = rawTicker.trim().toUpperCase();
  const company = await withRetry(() =>
    db.company.findUnique({ where: { ticker }, select: { id: true, ticker: true } }),
  );
  if (!company) throw new ValuationModelNotFoundError(`No company found for "${ticker}".`);
  return company;
}

async function computeSnapshot(
  ticker: string,
  assumptions: DcfAssumptions,
  deltas: ScenarioDeltas | null,
) {
  let overview;
  let periods;
  try {
    overview = await getCompanyOverview(ticker);
    periods = (await getFinancials(ticker, 'annual')).periods;
  } catch {
    throw new ValuationDataUnavailableError();
  }
  if (!overview || periods.length === 0) throw new ValuationDataUnavailableError();
  return buildValuationSnapshot(overview, periods, assumptions, deltas ?? undefined);
}

interface AccessResult {
  model: ValuationModel;
  canWrite: boolean;
  isOwner: boolean;
}

async function resolveAccess(userId: string, modelId: string): Promise<AccessResult> {
  const model = await db.valuationModel.findUnique({ where: { id: modelId } });
  if (!model) throw new ValuationModelNotFoundError();
  if (model.ownerUserId === userId) return { model, canWrite: true, isOwner: true };
  if (model.workspaceId) {
    const member = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: model.workspaceId, userId } },
    });
    if (member) return { model, canWrite: canCreateOrEditResearch(member.role), isOwner: false };
  }
  throw new ValuationModelNotFoundError();
}

async function assertCanShareWith(userId: string, workspaceId: string | null): Promise<void> {
  if (!workspaceId) return;
  // Throws WorkspaceNotFoundError for non-members, mapped to 404 by routes.
  await requireWorkspaceMember(userId, workspaceId);
}

export interface ValuationModelSummary {
  id: string;
  name: string;
  description: string | null;
  ticker: string;
  ownerUserId: string;
  isOwner: boolean;
  canWrite: boolean;
  workspaceId: string | null;
  workspaceName: string | null;
  latestVersion: number;
  updatedAt: Date;
}

export async function listValuationModels(
  userId: string,
  rawTicker: string,
): Promise<ValuationModelSummary[]> {
  const company = await resolveCompanyId(rawTicker);
  const memberships = await db.workspaceMember.findMany({
    where: { userId },
    select: { workspaceId: true, role: true },
  });
  const roleByWorkspace = new Map(memberships.map((m) => [m.workspaceId, m.role]));

  const models = await db.valuationModel.findMany({
    where: {
      companyId: company.id,
      OR: [{ ownerUserId: userId }, { workspaceId: { in: memberships.map((m) => m.workspaceId) } }],
    },
    include: { workspace: { select: { name: true } } },
    orderBy: { updatedAt: 'desc' },
  });

  return models.map((m) => {
    const isOwner = m.ownerUserId === userId;
    const role = m.workspaceId ? roleByWorkspace.get(m.workspaceId) : undefined;
    return {
      id: m.id,
      name: m.name,
      description: m.description,
      ticker: company.ticker,
      ownerUserId: m.ownerUserId,
      isOwner,
      canWrite: isOwner || (role !== undefined && canCreateOrEditResearch(role)),
      workspaceId: m.workspaceId,
      workspaceName: m.workspace?.name ?? null,
      latestVersion: m.latestVersion,
      updatedAt: m.updatedAt,
    };
  });
}

export interface CreateValuationModelInput {
  name: unknown;
  description?: unknown;
  workspaceId?: unknown;
  assumptions: unknown;
  scenarioDeltas?: unknown;
  note?: unknown;
}

export async function createValuationModel(
  userId: string,
  rawTicker: string,
  input: CreateValuationModelInput,
): Promise<{ model: ValuationModel; version: ValuationModelVersion }> {
  const company = await resolveCompanyId(rawTicker);
  const name = parseName(input.name);
  const description = parseOptionalText(input.description, 'description');
  const note = parseOptionalText(input.note, 'note');
  const assumptions = parseAssumptions(input.assumptions);
  const deltas = parseDeltas(input.scenarioDeltas);
  const workspaceId =
    typeof input.workspaceId === 'string' && input.workspaceId ? input.workspaceId : null;
  await assertCanShareWith(userId, workspaceId);

  const snapshot = await computeSnapshot(company.ticker, assumptions, deltas);

  return db.$transaction(async (tx) => {
    const model = await tx.valuationModel.create({
      data: {
        companyId: company.id,
        ownerUserId: userId,
        workspaceId,
        name,
        description,
        latestVersion: 1,
      },
    });
    const version = await tx.valuationModelVersion.create({
      data: {
        modelId: model.id,
        version: 1,
        createdByUserId: userId,
        note,
        assumptions: assumptions as unknown as Prisma.InputJsonValue,
        scenarioDeltas: deltas ? (deltas as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        inputsSnapshot: snapshot.inputs as unknown as Prisma.InputJsonValue,
        outputsSnapshot: snapshot.outputs as unknown as Prisma.InputJsonValue,
      },
    });
    return { model, version };
  });
}

export async function saveValuationModelVersion(
  userId: string,
  modelId: string,
  input: { assumptions: unknown; scenarioDeltas?: unknown; note?: unknown },
): Promise<ValuationModelVersion> {
  const { model, canWrite } = await resolveAccess(userId, modelId);
  if (!canWrite) throw new ValuationModelForbiddenError();
  const assumptions = parseAssumptions(input.assumptions);
  const deltas = parseDeltas(input.scenarioDeltas);
  const note = parseOptionalText(input.note, 'note');

  const company = await db.company.findUniqueOrThrow({
    where: { id: model.companyId },
    select: { ticker: true },
  });
  const snapshot = await computeSnapshot(company.ticker, assumptions, deltas);

  return db.$transaction(async (tx) => {
    // The increment is atomic, so two concurrent saves get distinct numbers.
    const updated = await tx.valuationModel.update({
      where: { id: modelId },
      data: { latestVersion: { increment: 1 } },
    });
    return tx.valuationModelVersion.create({
      data: {
        modelId,
        version: updated.latestVersion,
        createdByUserId: userId,
        note,
        assumptions: assumptions as unknown as Prisma.InputJsonValue,
        scenarioDeltas: deltas ? (deltas as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        inputsSnapshot: snapshot.inputs as unknown as Prisma.InputJsonValue,
        outputsSnapshot: snapshot.outputs as unknown as Prisma.InputJsonValue,
      },
    });
  });
}

export interface ValuationModelDetail {
  model: ValuationModel;
  canWrite: boolean;
  isOwner: boolean;
  versions: (Pick<
    ValuationModelVersion,
    'id' | 'version' | 'note' | 'createdAt' | 'createdByUserId' | 'outputsSnapshot'
  > & { createdByEmail: string })[];
}

export async function getValuationModel(
  userId: string,
  modelId: string,
): Promise<ValuationModelDetail> {
  const { model, canWrite, isOwner } = await resolveAccess(userId, modelId);
  const versions = await db.valuationModelVersion.findMany({
    where: { modelId },
    orderBy: { version: 'desc' },
    select: {
      id: true,
      version: true,
      note: true,
      createdAt: true,
      createdByUserId: true,
      outputsSnapshot: true,
      createdBy: { select: { email: true } },
    },
  });
  return {
    model,
    canWrite,
    isOwner,
    versions: versions.map(({ createdBy, ...v }) => ({ ...v, createdByEmail: createdBy.email })),
  };
}

export async function getValuationModelVersion(
  userId: string,
  modelId: string,
  version: number,
): Promise<ValuationModelVersion> {
  await resolveAccess(userId, modelId);
  const row = await db.valuationModelVersion.findUnique({
    where: { modelId_version: { modelId, version } },
  });
  if (!row) throw new ValuationModelNotFoundError('Version not found.');
  return row;
}

export async function compareValuationModelVersions(
  userId: string,
  modelId: string,
  fromVersion: number,
  toVersion: number,
): Promise<{ assumptionChanges: AssumptionChange[]; outputChanges: AssumptionChange[] }> {
  const [from, to] = await Promise.all([
    getValuationModelVersion(userId, modelId, fromVersion),
    getValuationModelVersion(userId, modelId, toVersion),
  ]);
  return {
    assumptionChanges: diffAssumptions(
      { assumptions: from.assumptions, scenarioDeltas: from.scenarioDeltas },
      { assumptions: to.assumptions, scenarioDeltas: to.scenarioDeltas },
    ),
    outputChanges: diffAssumptions(from.outputsSnapshot, to.outputsSnapshot),
  };
}

export async function updateValuationModelSharing(
  userId: string,
  modelId: string,
  input: { workspaceId?: unknown; name?: unknown; description?: unknown },
): Promise<ValuationModel> {
  const { isOwner } = await resolveAccess(userId, modelId);
  if (!isOwner) throw new ValuationModelForbiddenError('Only the model owner can change this.');

  const data: Prisma.ValuationModelUncheckedUpdateInput = {};
  if (input.workspaceId !== undefined) {
    const workspaceId =
      typeof input.workspaceId === 'string' && input.workspaceId ? input.workspaceId : null;
    await assertCanShareWith(userId, workspaceId);
    data.workspaceId = workspaceId;
  }
  if (input.name !== undefined) data.name = parseName(input.name);
  if (input.description !== undefined)
    data.description = parseOptionalText(input.description, 'description');
  return db.valuationModel.update({ where: { id: modelId }, data });
}

export async function deleteValuationModel(userId: string, modelId: string): Promise<void> {
  const { isOwner } = await resolveAccess(userId, modelId);
  if (!isOwner) throw new ValuationModelForbiddenError('Only the model owner can delete it.');
  await db.valuationModel.delete({ where: { id: modelId } });
}

export interface OwnedValuationModelSummary {
  id: string;
  name: string;
  ticker: string;
  companyName: string;
  latestVersion: number;
  updatedAt: Date;
}

/** Every model the user owns, across companies, newest first — the Retail
 * "My models" list. Owner-only by design: workspace models stay in Enterprise. */
export async function listOwnedValuationModels(
  userId: string,
  limit = 100,
): Promise<OwnedValuationModelSummary[]> {
  const models = await db.valuationModel.findMany({
    where: { ownerUserId: userId },
    include: { company: { select: { ticker: true, name: true } } },
    orderBy: { updatedAt: 'desc' },
    take: limit,
  });
  return models.map((m) => ({
    id: m.id,
    name: m.name,
    ticker: m.company.ticker,
    companyName: m.company.name,
    latestVersion: m.latestVersion,
    updatedAt: m.updatedAt,
  }));
}

export async function countOwnedValuationModels(userId: string): Promise<number> {
  return db.valuationModel.count({ where: { ownerUserId: userId } });
}

export interface RetailLoadedModel {
  id: string;
  name: string;
  version: number;
  canWrite: boolean;
  assumptions: DcfAssumptions;
}

/** The latest version of a model the user can read, for a Retail company
 * page. Null (never an error page) when it does not exist, is not theirs,
 * belongs to a different company, or has no versions. */
export async function loadModelForCompany(
  userId: string,
  modelId: string,
  rawTicker: string,
): Promise<RetailLoadedModel | null> {
  try {
    const { model, canWrite } = await resolveAccess(userId, modelId);
    const company = await resolveCompanyId(rawTicker);
    if (model.companyId !== company.id || model.latestVersion < 1) return null;
    const row = await db.valuationModelVersion.findUnique({
      where: { modelId_version: { modelId, version: model.latestVersion } },
    });
    if (!row) return null;
    const parsed = dcfAssumptionsSchema.safeParse(row.assumptions);
    if (!parsed.success) return null;
    return {
      id: model.id,
      name: model.name,
      version: row.version,
      canWrite,
      assumptions: parsed.data,
    };
  } catch (error) {
    if (error instanceof ValuationModelNotFoundError) return null;
    throw error;
  }
}
