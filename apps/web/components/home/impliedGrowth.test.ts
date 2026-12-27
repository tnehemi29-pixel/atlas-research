import { describe, expect, it } from 'vitest';
import { SAMPLE_MODEL, impliedGrowth, priceForGrowth } from './impliedGrowth';

describe('homepage sample reverse DCF', () => {
  it('implies the starting growth at the starting price', () => {
    expect(impliedGrowth(SAMPLE_MODEL.startPrice)).toBeCloseTo(SAMPLE_MODEL.startGrowth, 4);
  });

  it('round-trips price and growth', () => {
    for (const g of [0, 0.03, 0.061, 0.12]) {
      expect(impliedGrowth(priceForGrowth(g))).toBeCloseTo(g, 4);
    }
  });

  it('rises with the price', () => {
    expect(impliedGrowth(150)).toBeGreaterThan(impliedGrowth(100));
  });
});
