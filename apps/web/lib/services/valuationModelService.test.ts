import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/services/companyService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services/companyService')>();
  return { ...actual, getCompanyOverview: vi.fn() };
});
vi.mock('@/lib/services/financialDataService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services/financialDataService')>();
  return { ...actual, getFinancials: vi.fn() };
});

import type { User } from '@prisma/client';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/auth/password';
import { getCompanyOverview } from '@/lib/services/companyService';
import { getFinancials } from '@/lib/services/financialDataService';
import { buildDefaultAssumptions, runDcf } from '@/lib/valuation/engine';
import { buildMarketData } from '@/lib/valuation/marketData';
import { deriveHistoricalYears } from '@/lib/valuation/historicals';
import { makeAnnualHistory, makeOverview } from '@/lib/testing/financialFixtures';
import {
  InvalidValuationModelInputError,
  ValuationModelForbiddenError,
  ValuationModelNotFoundError,
  compareValuationModelVersions,
  createValuationModel,
  deleteValuationModel,
  getValuationModel,
  getValuationModelVersion,
  listValuationModels,
  saveValuationModelVersion,
  updateValuationModelSharing,
} from './valuationModelService';
import {
  clearUserCostOfDebtOverride,
  getScopedCostOfDebtAssumption,
  saveUserCostOfDebtOverride,
} from './valuationOverrideService';

const TICKER = 'ZZVMS1';
const EMAIL = 'zz-valuation-model-test@example.com';
const periods = makeAnnualHistory();
const overview = makeOverview(TICKER);

let owner: User;
let analyst: User;
let viewer: User;
let outsider: User;
let workspaceId: string;

async function cleanup() {
  await db.valuationModel.deleteMany({ where: { company: { ticker: TICKER } } });
  await db.userValuationAssumption.deleteMany({ where: { company: { ticker: TICKER } } });
  await db.workspace.deleteMany({ where: { slug: 'zz-valuation-model-test' } });
  await db.user.deleteMany({ where: { email: { contains: EMAIL } } });
  await db.company.deleteMany({ where: { ticker: TICKER } });
}

async function makeUser(prefix: string): Promise<User> {
  return db.user.create({
    data: { email: `${prefix}-${EMAIL}`, passwordHash: await hashPassword('irrelevant') },
  });
}

/** JSON round-trips through Postgres can drop the 17th significant digit. */
function expectSameNumber(actual: number | null | undefined, expected: number | null) {
  expect(expected).not.toBeNull();
  expect(Math.abs((actual as number) - (expected as number))).toBeLessThanOrEqual(
    Math.abs(expected as number) * 1e-12,
  );
}

function defaults() {
  return buildDefaultAssumptions(buildMarketData(overview, periods));
}

describe('valuationModelService (real Postgres)', () => {
  beforeAll(async () => {
    await cleanup();
    await db.company.create({ data: { ticker: TICKER, name: 'Valuation Model Test Co.' } });
    owner = await makeUser('owner');
    analyst = await makeUser('analyst');
    viewer = await makeUser('viewer');
    outsider = await makeUser('outsider');
    const workspace = await db.workspace.create({
      data: { name: 'VM Test', slug: 'zz-valuation-model-test', createdByUserId: owner.id },
    });
    workspaceId = workspace.id;
    await db.workspaceMember.createMany({
      data: [
        { workspaceId, userId: owner.id, role: 'OWNER' },
        { workspaceId, userId: analyst.id, role: 'ANALYST' },
        { workspaceId, userId: viewer.id, role: 'VIEWER' },
      ],
    });
  });
  afterAll(cleanup);

  beforeEach(() => {
    vi.mocked(getCompanyOverview).mockResolvedValue(overview);
    vi.mocked(getFinancials).mockResolvedValue({
      ticker: TICKER,
      periodType: 'annual',
      periods,
      stale: false,
      dataAsOf: null,
    });
  });

  it('creates version 1 with outputs recomputed on the server (identical to running the engine directly)', async () => {
    const assumptions = defaults();
    const { model, version } = await createValuationModel(owner.id, TICKER, {
      name: 'Base case',
      assumptions,
      note: 'first',
    });
    expect(model.latestVersion).toBe(1);
    expect(version.version).toBe(1);

    const expected = runDcf({
      historicals: deriveHistoricalYears(periods),
      marketData: buildMarketData(overview, periods),
      assumptions,
    });
    const outputs = version.outputsSnapshot as Record<string, number | null>;
    expect(expected.impliedSharePrice).not.toBeNull();
    expectSameNumber(outputs.impliedSharePrice, expected.impliedSharePrice);
    expectSameNumber(outputs.enterpriseValue, expected.enterpriseValue);
    expectSameNumber(outputs.wacc, expected.wacc.wacc.value);
  });

  it('appends versions, never edits them, and numbers concurrent saves distinctly', async () => {
    const { model } = await createValuationModel(owner.id, TICKER, {
      name: 'Concurrency',
      assumptions: defaults(),
    });
    const a = defaults();
    a.wacc.beta = 1.3;
    const saves = await Promise.all(
      [1, 2, 3].map(() => saveValuationModelVersion(owner.id, model.id, { assumptions: a })),
    );
    expect(saves.map((v) => v.version).sort()).toEqual([2, 3, 4]);
    const v1 = await getValuationModelVersion(owner.id, model.id, 1);
    expect((v1.assumptions as { wacc: { beta: number } }).wacc.beta).toBe(1.1);
  });

  it('restoring a version reproduces its saved output exactly', async () => {
    const tweaked = defaults();
    tweaked.terminalValue.perpetuityGrowthRate = 0.03;
    const { model } = await createValuationModel(owner.id, TICKER, {
      name: 'Restore',
      assumptions: tweaked,
    });
    const v1 = await getValuationModelVersion(owner.id, model.id, 1);
    const rerun = runDcf({
      historicals: deriveHistoricalYears(periods),
      marketData: buildMarketData(overview, periods),
      assumptions: v1.assumptions as unknown as ReturnType<typeof defaults>,
    });
    expectSameNumber(
      (v1.outputsSnapshot as { impliedSharePrice: number }).impliedSharePrice,
      rerun.impliedSharePrice,
    );
  });

  it('lists what changed between two versions', async () => {
    const { model } = await createValuationModel(owner.id, TICKER, {
      name: 'Diff',
      assumptions: defaults(),
    });
    const next = defaults();
    next.wacc.beta = 1.4;
    next.forecastYears = 7;
    await saveValuationModelVersion(owner.id, model.id, { assumptions: next });
    const diff = await compareValuationModelVersions(owner.id, model.id, 1, 2);
    expect(diff.assumptionChanges.map((c) => c.path)).toEqual([
      'assumptions.forecastYears',
      'assumptions.wacc.beta',
    ]);
    expect(diff.outputChanges.some((c) => c.path === 'impliedSharePrice')).toBe(true);
  });

  it('rejects malformed assumptions without saving anything', async () => {
    const bad = { ...defaults(), wacc: { ...defaults().wacc, beta: Number.NaN } };
    await expect(
      createValuationModel(owner.id, TICKER, { name: 'Bad', assumptions: bad }),
    ).rejects.toThrow(InvalidValuationModelInputError);
    await expect(
      createValuationModel(owner.id, TICKER, {
        name: 'Extra key',
        assumptions: { ...defaults(), injected: true },
      }),
    ).rejects.toThrow(InvalidValuationModelInputError);
    const names = (await listValuationModels(owner.id, TICKER)).map((m) => m.name);
    expect(names).not.toContain('Bad');
    expect(names).not.toContain('Extra key');
  });

  it('keeps a private model invisible to everyone but its owner', async () => {
    const { model } = await createValuationModel(owner.id, TICKER, {
      name: 'Private',
      assumptions: defaults(),
    });
    for (const user of [analyst, viewer, outsider]) {
      await expect(getValuationModel(user.id, model.id)).rejects.toThrow(
        ValuationModelNotFoundError,
      );
      expect((await listValuationModels(user.id, TICKER)).map((m) => m.id)).not.toContain(model.id);
    }
  });

  it('applies workspace roles to a shared model: analysts save versions, viewers read, outsiders see nothing', async () => {
    const { model } = await createValuationModel(owner.id, TICKER, {
      name: 'Shared',
      assumptions: defaults(),
      workspaceId,
    });

    const viaAnalyst = await saveValuationModelVersion(analyst.id, model.id, {
      assumptions: defaults(),
    });
    expect(viaAnalyst.version).toBe(2);

    expect((await getValuationModel(viewer.id, model.id)).canWrite).toBe(false);
    await expect(
      saveValuationModelVersion(viewer.id, model.id, { assumptions: defaults() }),
    ).rejects.toThrow(ValuationModelForbiddenError);
    await expect(getValuationModel(outsider.id, model.id)).rejects.toThrow(
      ValuationModelNotFoundError,
    );

    await expect(deleteValuationModel(analyst.id, model.id)).rejects.toThrow(
      ValuationModelForbiddenError,
    );
    await expect(
      updateValuationModelSharing(analyst.id, model.id, { workspaceId: null }),
    ).rejects.toThrow(ValuationModelForbiddenError);
  });

  it('does not let a user share into a workspace they are not a member of', async () => {
    await expect(
      createValuationModel(outsider.id, TICKER, {
        name: 'Sneaky',
        assumptions: defaults(),
        workspaceId,
      }),
    ).rejects.toThrow();
  });
});

describe('per-user cost-of-debt assumptions (real Postgres)', () => {
  const TICKER2 = 'ZZVMS2';
  let userA: User;
  let userB: User;

  beforeAll(async () => {
    await db.userValuationAssumption.deleteMany({ where: { company: { ticker: TICKER2 } } });
    await db.user.deleteMany({ where: { email: { contains: `cod-${EMAIL}` } } });
    await db.company.deleteMany({ where: { ticker: TICKER2 } });
    await db.company.create({ data: { ticker: TICKER2, name: 'COD Test Co.' } });
    userA = await makeUser('cod-a');
    userB = await makeUser('cod-b');
  });
  afterAll(async () => {
    await db.userValuationAssumption.deleteMany({ where: { company: { ticker: TICKER2 } } });
    await db.user.deleteMany({ where: { email: { contains: `cod-${EMAIL}` } } });
    await db.company.deleteMany({ where: { ticker: TICKER2 } });
  });

  it("one user's saved assumption never changes what another user sees", async () => {
    await saveUserCostOfDebtOverride(userA.id, TICKER2, 0.06, 'A’s source');
    expect(await getScopedCostOfDebtAssumption(userA.id, TICKER2)).toEqual({
      costOfDebtOverride: 0.06,
      costOfDebtOverrideSource: 'A’s source',
      scope: 'user',
    });
    expect(await getScopedCostOfDebtAssumption(userB.id, TICKER2)).toBeNull();
    expect(await getScopedCostOfDebtAssumption(null, TICKER2)).toBeNull();

    const company = await db.company.findUniqueOrThrow({ where: { ticker: TICKER2 } });
    expect(company.costOfDebtOverride).toBeNull();
  });

  it('falls back to a legacy shared value, labelled as such, until the user decides', async () => {
    await db.company.update({
      where: { ticker: TICKER2 },
      data: { costOfDebtOverride: 0.05, costOfDebtOverrideSource: 'legacy' },
    });
    expect(await getScopedCostOfDebtAssumption(userB.id, TICKER2)).toEqual({
      costOfDebtOverride: 0.05,
      costOfDebtOverrideSource: 'legacy',
      scope: 'legacyShared',
    });
    // A's own value still wins for A.
    expect((await getScopedCostOfDebtAssumption(userA.id, TICKER2))?.costOfDebtOverride).toBe(0.06);

    // Clearing is a decision: B no longer gets the legacy fallback.
    await clearUserCostOfDebtOverride(userB.id, TICKER2);
    expect(await getScopedCostOfDebtAssumption(userB.id, TICKER2)).toBeNull();
    // And the legacy shared value itself is untouched.
    const company = await db.company.findUniqueOrThrow({ where: { ticker: TICKER2 } });
    expect(company.costOfDebtOverride).toBe(0.05);
  });
});
