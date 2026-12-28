import { describe, expect, it } from 'vitest';
import { isFund } from './funds';

describe('isFund', () => {
  it('recognizes funds by ticker, name or industry', () => {
    expect(isFund({ ticker: 'APPLX', name: 'Appleseed' })).toBe(true);
    expect(isFund({ ticker: 'MIY', name: 'BlackRock MuniYield Michigan Quality Fund, Inc.' })).toBe(
      true,
    );
    expect(isFund({ ticker: 'SPXX', name: 'Nuveen', industry: 'Asset Management - Income' })).toBe(
      true,
    );
  });
  it('leaves operating companies alone', () => {
    expect(isFund({ ticker: 'BX', name: 'Blackstone Inc.', industry: 'Asset Management' })).toBe(
      false,
    );
    expect(isFund({ ticker: 'GOOGL', name: 'Alphabet Inc.' })).toBe(false);
    expect(isFund({ ticker: 'NFLX', name: 'Netflix, Inc.' })).toBe(false);
  });
});
