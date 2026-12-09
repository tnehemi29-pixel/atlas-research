import { describe, expect, it } from 'vitest';
import { diffAssumptions } from './assumptionsDiff';

describe('diffAssumptions', () => {
  it('lists changed leaves with dotted paths in a stable order', () => {
    expect(
      diffAssumptions(
        { wacc: { beta: 1.1, riskFreeRate: 0.04 }, rates: [0.05, 0.04] },
        { wacc: { beta: 1.3, riskFreeRate: 0.04 }, rates: [0.05, 0.03] },
      ),
    ).toEqual([
      { path: 'rates.1', before: 0.04, after: 0.03 },
      { path: 'wacc.beta', before: 1.1, after: 1.3 },
    ]);
  });

  it('expands a section present on only one side into its fields', () => {
    expect(diffAssumptions({}, { equityBridge: { subtractOperatingLeases: true } })).toEqual([
      { path: 'equityBridge.subtractOperatingLeases', before: undefined, after: true },
    ]);
    expect(diffAssumptions({ equityBridge: { subtractOperatingLeases: false } }, {})).toEqual([
      { path: 'equityBridge.subtractOperatingLeases', before: false, after: undefined },
    ]);
  });

  it('treats null and undefined as the same (no change)', () => {
    expect(diffAssumptions({ a: null }, {})).toEqual([]);
  });

  it('reports nothing for identical inputs', () => {
    expect(diffAssumptions({ a: { b: [1, 2] } }, { a: { b: [1, 2] } })).toEqual([]);
  });
});
