import type { User } from '@prisma/client';
import { db } from '@/lib/db';
import { ValuationModelForbiddenError } from '@/lib/services/valuationModelService';
import { getRetailEntitlements } from './index';

/**
 * Enforces the Retail plan's saved-model limit before a new model is created.
 * Accounts that belong to an Enterprise workspace are not Retail-limited:
 * their models are governed by the workspace, not by a Retail plan.
 */
export async function assertCanCreateSavedModel(user: User): Promise<void> {
  const membership = await db.workspaceMember.findFirst({
    where: { userId: user.id },
    select: { id: true },
  });
  if (membership) return;
  const { maxSavedModels, features } = getRetailEntitlements(user);
  if (!features.savedModels) {
    throw new ValuationModelForbiddenError('Saving models is not included in your plan.');
  }
  if (maxSavedModels === null) return;
  const owned = await db.valuationModel.count({ where: { ownerUserId: user.id } });
  if (owned >= maxSavedModels) {
    throw new ValuationModelForbiddenError(
      `You have saved ${owned} models, the most your plan allows. Delete one to save another.`,
    );
  }
}
