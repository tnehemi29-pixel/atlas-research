import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth/requireUser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/requireUser')>();
  return { ...actual, requireUser: vi.fn() };
});
vi.mock('@/lib/services/valuationModelService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services/valuationModelService')>();
  return {
    ...actual,
    listValuationModels: vi.fn(),
    createValuationModel: vi.fn(),
    getValuationModel: vi.fn(),
    updateValuationModelSharing: vi.fn(),
    deleteValuationModel: vi.fn(),
    saveValuationModelVersion: vi.fn(),
    getValuationModelVersion: vi.fn(),
    compareValuationModelVersions: vi.fn(),
  };
});

vi.mock('@/lib/entitlements/savedModelLimit', () => ({ assertCanCreateSavedModel: vi.fn() }));

import { requireUser, UnauthorizedError } from '@/lib/auth/requireUser';
import {
  InvalidValuationModelInputError,
  ValuationDataUnavailableError,
  ValuationModelForbiddenError,
  ValuationModelNotFoundError,
  compareValuationModelVersions,
  createValuationModel,
  deleteValuationModel,
  getValuationModelVersion,
  saveValuationModelVersion,
} from '@/lib/services/valuationModelService';
import { WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import * as listRoute from '../companies/[ticker]/valuation/models/route';
import * as modelRoute from './[id]/route';
import * as versionsRoute from './[id]/versions/route';
import * as versionRoute from './[id]/versions/[version]/route';
import * as compareRoute from './[id]/compare/route';

function req(path: string, method = 'GET', body?: unknown): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const user = { id: 'user-1' } as Awaited<ReturnType<typeof requireUser>>;

describe('valuation model routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requireUser).mockResolvedValue(user);
  });

  it('every route returns 401 when signed out, without touching the service', async () => {
    vi.mocked(requireUser).mockRejectedValue(new UnauthorizedError());
    const t = { params: { ticker: 'AAPL' } };
    const m = { params: { id: 'm1' } };
    const responses = await Promise.all([
      listRoute.GET(req('/x'), t),
      listRoute.POST(req('/x', 'POST', {}), t),
      modelRoute.GET(req('/x'), m),
      modelRoute.PATCH(req('/x', 'PATCH', {}), m),
      modelRoute.DELETE(req('/x', 'DELETE'), m),
      versionsRoute.POST(req('/x', 'POST', {}), m),
      versionRoute.GET(req('/x'), { params: { id: 'm1', version: '1' } }),
      compareRoute.GET(req('/x?from=1&to=2'), m),
    ]);
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 401, 401, 401]);
    expect(createValuationModel).not.toHaveBeenCalled();
    expect(deleteValuationModel).not.toHaveBeenCalled();
  });

  it('creates a model for the signed-in user and returns 201', async () => {
    vi.mocked(createValuationModel).mockResolvedValue({
      model: { id: 'm1' },
      version: { version: 1 },
    } as never);
    const res = await listRoute.POST(
      req('/x', 'POST', { name: 'Base', assumptions: { a: 1 }, ownerUserId: 'someone-else' }),
      { params: { ticker: 'AAPL' } },
    );
    expect(res.status).toBe(201);
    // The owner always comes from the session, never from the body.
    expect(createValuationModel).toHaveBeenCalledWith('user-1', 'AAPL', {
      name: 'Base',
      description: undefined,
      workspaceId: undefined,
      assumptions: { a: 1 },
      scenarioDeltas: undefined,
      note: undefined,
    });
  });

  it('rejects a body that is not a JSON object', async () => {
    const res = await versionsRoute.POST(req('/x', 'POST', [1, 2]), { params: { id: 'm1' } });
    expect(res.status).toBe(400);
    expect(saveValuationModelVersion).not.toHaveBeenCalled();
  });

  it.each([
    [new InvalidValuationModelInputError('bad'), 400],
    [new ValuationModelForbiddenError(), 403],
    [new ValuationModelNotFoundError(), 404],
    [new WorkspaceNotFoundError(), 404],
    [new ValuationDataUnavailableError(), 503],
  ])('maps %s to HTTP %i', async (error, status) => {
    vi.mocked(saveValuationModelVersion).mockRejectedValue(error);
    const res = await versionsRoute.POST(req('/x', 'POST', { assumptions: {} }), {
      params: { id: 'm1' },
    });
    expect(res.status).toBe(status);
  });

  it('validates version numbers before calling the service', async () => {
    for (const v of ['0', '-1', '1.5', 'abc']) {
      const res = await versionRoute.GET(req('/x'), { params: { id: 'm1', version: v } });
      expect(res.status).toBe(400);
    }
    const res = await compareRoute.GET(req('/x?from=1'), { params: { id: 'm1' } });
    expect(res.status).toBe(400);
    expect(getValuationModelVersion).not.toHaveBeenCalled();
    expect(compareValuationModelVersions).not.toHaveBeenCalled();
  });

  it('deletes with 204', async () => {
    vi.mocked(deleteValuationModel).mockResolvedValue();
    const res = await modelRoute.DELETE(req('/x', 'DELETE'), { params: { id: 'm1' } });
    expect(res.status).toBe(204);
    expect(deleteValuationModel).toHaveBeenCalledWith('user-1', 'm1');
  });
});
