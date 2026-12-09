import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth/requireUser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/requireUser')>();
  return { ...actual, requireUser: vi.fn() };
});
vi.mock('@/lib/services/valuationOverrideService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services/valuationOverrideService')>();
  return {
    ...actual,
    saveUserCostOfDebtOverride: vi.fn(),
    clearUserCostOfDebtOverride: vi.fn(),
    saveCostOfDebtOverride: vi.fn(),
    clearCostOfDebtOverride: vi.fn(),
  };
});

import { DELETE, PUT } from './route';
import { requireUser, UnauthorizedError } from '@/lib/auth/requireUser';
import {
  CompanyNotFoundError,
  InvalidCostOfDebtOverrideError,
  clearCostOfDebtOverride,
  clearUserCostOfDebtOverride,
  saveCostOfDebtOverride,
  saveUserCostOfDebtOverride,
} from '@/lib/services/valuationOverrideService';

function makeRequest(path: string, body?: unknown): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'), {
    method: body === undefined ? 'DELETE' : 'PUT',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const PATH = '/api/v1/companies/AAPL/valuation/cost-of-debt';

describe('PUT/DELETE cost-of-debt route (per-user assumptions)', () => {
  beforeEach(() => {
    vi.mocked(requireUser)
      .mockReset()
      .mockResolvedValue({ id: 'user-1' } as never);
    vi.mocked(saveUserCostOfDebtOverride).mockReset();
    vi.mocked(clearUserCostOfDebtOverride).mockReset();
    vi.mocked(saveCostOfDebtOverride).mockReset();
    vi.mocked(clearCostOfDebtOverride).mockReset();
  });

  it('PUT saves to the signed-in user, never to the shared company row', async () => {
    vi.mocked(saveUserCostOfDebtOverride).mockResolvedValue(0.0578);
    const response = await PUT(makeRequest(PATH, { costOfDebtOverride: 0.0578 }), {
      params: { ticker: 'AAPL' },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ costOfDebtOverride: 0.0578 });
    expect(saveUserCostOfDebtOverride).toHaveBeenCalledWith('user-1', 'AAPL', 0.0578, null);
    expect(saveCostOfDebtOverride).not.toHaveBeenCalled();
  });

  it('DELETE clears only the signed-in user’s assumption', async () => {
    vi.mocked(clearUserCostOfDebtOverride).mockResolvedValue(undefined);
    const response = await DELETE(makeRequest(PATH), { params: { ticker: 'AAPL' } });
    expect(response.status).toBe(200);
    expect(clearUserCostOfDebtOverride).toHaveBeenCalledWith('user-1', 'AAPL');
    expect(clearCostOfDebtOverride).not.toHaveBeenCalled();
  });

  it('requires sign-in', async () => {
    vi.mocked(requireUser).mockRejectedValue(new UnauthorizedError());
    const response = await PUT(makeRequest(PATH, { costOfDebtOverride: 0.05 }), {
      params: { ticker: 'AAPL' },
    });
    expect(response.status).toBe(401);
    expect(saveUserCostOfDebtOverride).not.toHaveBeenCalled();
  });

  it('maps InvalidCostOfDebtOverrideError to 400', async () => {
    vi.mocked(saveUserCostOfDebtOverride).mockRejectedValue(
      new InvalidCostOfDebtOverrideError('bad rate'),
    );
    const response = await PUT(makeRequest(PATH, { costOfDebtOverride: 6.5 }), {
      params: { ticker: 'AAPL' },
    });
    expect(response.status).toBe(400);
  });

  it('maps CompanyNotFoundError to 404', async () => {
    vi.mocked(saveUserCostOfDebtOverride).mockRejectedValue(new CompanyNotFoundError('nope'));
    const response = await PUT(makeRequest(PATH, { costOfDebtOverride: 0.05 }), {
      params: { ticker: 'ZZZ' },
    });
    expect(response.status).toBe(404);
  });
});
