import type { RetailPlan } from '@prisma/client';

/**
 * What each Retail plan can do. One table, read everywhere, so adding paid
 * tiers later is a change here (and a billing integration), not a hunt
 * through pages and routes.
 *
 * No prices live here and nothing is charged. BETA is the plan every account
 * gets during the beta; FREE and PLUS exist so the gates are real and tested
 * before a pricing decision is made.
 */

export type RetailFeature =
  | 'companyResearch'
  | 'valuation'
  | 'whatYouHaveToBelieve'
  | 'comps'
  | 'savedModels'
  | 'aiAssistant';

export interface RetailEntitlements {
  plan: RetailPlan;
  features: Record<RetailFeature, boolean>;
  /** Saved valuation models a user may own (all companies). null = no limit. */
  maxSavedModels: number | null;
  /** AI assistant questions per user per day. 0 when the feature is off. */
  aiQuestionsPerDay: number;
}

const ALL_ON: Record<RetailFeature, boolean> = {
  companyResearch: true,
  valuation: true,
  whatYouHaveToBelieve: true,
  comps: true,
  savedModels: true,
  aiAssistant: true,
};

const PLANS: Record<RetailPlan, Omit<RetailEntitlements, 'plan'>> = {
  BETA: { features: ALL_ON, maxSavedModels: 25, aiQuestionsPerDay: 20 },
  FREE: {
    features: { ...ALL_ON, aiAssistant: false },
    maxSavedModels: 3,
    aiQuestionsPerDay: 0,
  },
  PLUS: { features: ALL_ON, maxSavedModels: null, aiQuestionsPerDay: 50 },
};

/** Signed-out visitors can research companies and see valuations, but
 * nothing that saves or spends. */
const ANONYMOUS: RetailEntitlements = {
  plan: 'FREE',
  features: {
    companyResearch: true,
    valuation: true,
    whatYouHaveToBelieve: true,
    comps: true,
    savedModels: false,
    aiAssistant: false,
  },
  maxSavedModels: 0,
  aiQuestionsPerDay: 0,
};

export function getRetailEntitlements(user: { retailPlan: RetailPlan } | null): RetailEntitlements {
  if (!user) return ANONYMOUS;
  return { plan: user.retailPlan, ...PLANS[user.retailPlan] };
}

export class FeatureNotIncludedError extends Error {
  constructor(public readonly feature: RetailFeature) {
    super(`Your plan does not include ${feature}.`);
    this.name = 'FeatureNotIncludedError';
  }
}

export function requireRetailFeature(
  entitlements: RetailEntitlements,
  feature: RetailFeature,
): void {
  if (!entitlements.features[feature]) throw new FeatureNotIncludedError(feature);
}
