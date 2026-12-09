import { describe, expect, it } from 'vitest';
import { FeatureNotIncludedError, getRetailEntitlements, requireRetailFeature } from './index';

describe('getRetailEntitlements', () => {
  it('gives beta accounts every Retail feature with a bounded AI quota', () => {
    const e = getRetailEntitlements({ retailPlan: 'BETA' });
    expect(Object.values(e.features).every(Boolean)).toBe(true);
    expect(e.aiQuestionsPerDay).toBeGreaterThan(0);
  });

  it('keeps AI off and saved models limited on FREE', () => {
    const e = getRetailEntitlements({ retailPlan: 'FREE' });
    expect(e.features.aiAssistant).toBe(false);
    expect(e.aiQuestionsPerDay).toBe(0);
    expect(e.maxSavedModels).toBe(3);
  });

  it('lets signed-out visitors research but not save or spend', () => {
    const e = getRetailEntitlements(null);
    expect(e.features.valuation).toBe(true);
    expect(e.features.savedModels).toBe(false);
    expect(e.features.aiAssistant).toBe(false);
  });

  it('requireRetailFeature throws a typed error for a missing feature', () => {
    expect(() =>
      requireRetailFeature(getRetailEntitlements({ retailPlan: 'FREE' }), 'aiAssistant'),
    ).toThrow(FeatureNotIncludedError);
    expect(() =>
      requireRetailFeature(getRetailEntitlements({ retailPlan: 'PLUS' }), 'aiAssistant'),
    ).not.toThrow();
  });
});
