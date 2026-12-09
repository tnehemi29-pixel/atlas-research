import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({
  db: {
    workspaceMember: { findFirst: vi.fn() },
    valuationModel: { count: vi.fn() },
  },
}));

import { db } from '@/lib/db';
import { ValuationModelForbiddenError } from '@/lib/services/valuationModelService';
import { assertCanCreateSavedModel } from './savedModelLimit';

type U = Parameters<typeof assertCanCreateSavedModel>[0];
const user = (retailPlan: 'BETA' | 'FREE' | 'PLUS') => ({ id: 'u1', retailPlan }) as unknown as U;

describe('assertCanCreateSavedModel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(db.workspaceMember.findFirst).mockResolvedValue(null);
  });

  it('allows a beta user under the limit of 25', async () => {
    vi.mocked(db.valuationModel.count).mockResolvedValue(24);
    await expect(assertCanCreateSavedModel(user('BETA'))).resolves.toBeUndefined();
  });

  it('blocks a beta user at 25 models', async () => {
    vi.mocked(db.valuationModel.count).mockResolvedValue(25);
    await expect(assertCanCreateSavedModel(user('BETA'))).rejects.toBeInstanceOf(
      ValuationModelForbiddenError,
    );
  });

  it('blocks a free user at 3 models', async () => {
    vi.mocked(db.valuationModel.count).mockResolvedValue(3);
    await expect(assertCanCreateSavedModel(user('FREE'))).rejects.toThrow(/3 models/);
  });

  it('never counts for unlimited plans', async () => {
    await expect(assertCanCreateSavedModel(user('PLUS'))).resolves.toBeUndefined();
    expect(db.valuationModel.count).not.toHaveBeenCalled();
  });

  it('does not limit workspace (Enterprise) members', async () => {
    vi.mocked(db.workspaceMember.findFirst).mockResolvedValue({ id: 'm' } as never);
    await expect(assertCanCreateSavedModel(user('FREE'))).resolves.toBeUndefined();
    expect(db.valuationModel.count).not.toHaveBeenCalled();
  });
});
