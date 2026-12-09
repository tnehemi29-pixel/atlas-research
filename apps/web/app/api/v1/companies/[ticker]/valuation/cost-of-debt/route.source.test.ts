import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Same mocking shape as route.test.ts — the service's own validation
// (normalizeCostOfDebtSource) stays real; only persistence is mocked.
vi.mock('@/lib/auth/requireUser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/requireUser')>();
  return { ...actual, requireUser: vi.fn() };
});
vi.mock('@/lib/services/valuationOverrideService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services/valuationOverrideService')>();
  return { ...actual, saveUserCostOfDebtOverride: vi.fn(), clearUserCostOfDebtOverride: vi.fn() };
});
vi.mock('@/lib/services/integritySnapshotService', () => ({
  getCompanyIntegritySnapshot: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ db: { company: { findUnique: vi.fn() } } }));

import { DELETE, PUT } from './route';
import { requireUser } from '@/lib/auth/requireUser';
import {
  clearUserCostOfDebtOverride,
  saveUserCostOfDebtOverride,
} from '@/lib/services/valuationOverrideService';
import { getCompanyIntegritySnapshot } from '@/lib/services/integritySnapshotService';
import { db } from '@/lib/db';

function putRequest(body: unknown): NextRequest {
  return new NextRequest(
    new URL('/api/v1/companies/AAPL/valuation/cost-of-debt', 'http://localhost:3000'),
    {
      method: 'PUT',
      body: JSON.stringify(body),
    },
  );
}

describe('PUT/DELETE cost-of-debt route — source', () => {
  beforeEach(() => {
    vi.mocked(requireUser)
      .mockReset()
      .mockResolvedValue({ id: 'user-1' } as never);
    vi.mocked(saveUserCostOfDebtOverride).mockReset();
    vi.mocked(clearUserCostOfDebtOverride).mockReset();
    vi.mocked(db.company.findUnique)
      .mockReset()
      .mockResolvedValue({ id: 'company-1' } as never);
    vi.mocked(getCompanyIntegritySnapshot)
      .mockReset()
      .mockResolvedValue({} as never);
  });

  it('PUT: passes the trimmed source to the service and echoes rate + source', async () => {
    vi.mocked(saveUserCostOfDebtOverride).mockResolvedValue(0.045);

    const response = await PUT(
      putRequest({
        costOfDebtOverride: 0.045,
        costOfDebtOverrideSource: '  FY2025 10-K debt footnote ',
      }),
      {
        params: { ticker: 'AAPL' },
      },
    );

    expect(response.status).toBe(200);
    expect(saveUserCostOfDebtOverride).toHaveBeenCalledWith(
      'user-1',
      'AAPL',
      0.045,
      'FY2025 10-K debt footnote',
    );
    expect(await response.json()).toEqual({
      costOfDebtOverride: 0.045,
      costOfDebtOverrideSource: 'FY2025 10-K debt footnote',
    });
  });

  it('PUT: without a source, passes null and returns no source', async () => {
    vi.mocked(saveUserCostOfDebtOverride).mockResolvedValue(0.045);

    const response = await PUT(putRequest({ costOfDebtOverride: 0.045 }), {
      params: { ticker: 'AAPL' },
    });

    expect(response.status).toBe(200);
    expect(saveUserCostOfDebtOverride).toHaveBeenCalledWith('user-1', 'AAPL', 0.045, null);
    expect(await response.json()).toEqual({ costOfDebtOverride: 0.045 });
  });

  it('PUT: an invalid source is a 400 and nothing is saved', async () => {
    const response = await PUT(
      putRequest({ costOfDebtOverride: 0.045, costOfDebtOverrideSource: 12345 }),
      { params: { ticker: 'AAPL' } },
    );

    expect(response.status).toBe(400);
    expect(saveUserCostOfDebtOverride).not.toHaveBeenCalled();
  });

  it('PUT: an over-long source is a 400', async () => {
    const response = await PUT(
      putRequest({ costOfDebtOverride: 0.045, costOfDebtOverrideSource: 'x'.repeat(501) }),
      {
        params: { ticker: 'AAPL' },
      },
    );
    expect(response.status).toBe(400);
    expect(saveUserCostOfDebtOverride).not.toHaveBeenCalled();
  });

  it('DELETE: clears the override (the service clears the source with it)', async () => {
    vi.mocked(clearUserCostOfDebtOverride).mockResolvedValue(undefined);

    const response = await DELETE(
      new NextRequest(
        new URL('/api/v1/companies/AAPL/valuation/cost-of-debt', 'http://localhost:3000'),
        { method: 'DELETE' },
      ),
      {
        params: { ticker: 'AAPL' },
      },
    );

    expect(response.status).toBe(200);
    expect(clearUserCostOfDebtOverride).toHaveBeenCalledWith('user-1', 'AAPL');
    expect(await response.json()).toEqual({ costOfDebtOverride: null });
  });
});
