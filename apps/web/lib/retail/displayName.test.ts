import { describe, expect, it } from 'vitest';
import { displayCompanyName } from './displayName';

describe('displayCompanyName', () => {
  it.each([
    ['COSTCO WHOLESALE CORP /NEW', 'Costco Wholesale Corp.'],
    ['NIKE, Inc.', 'NIKE, Inc.'],
    ['COCA COLA CO', 'Coca Cola Co.'],
    ['AT&T INC.', 'AT&T Inc.'],
    ['INTERNATIONAL BUSINESS MACHINES CORP', 'International Business Machines Corp.'],
    ['HARLEY-DAVIDSON, INC.', 'Harley-Davidson, Inc.'],
    ['Apple Inc.', 'Apple Inc.'],
    ['TARGET CORP /MN/', 'Target Corp.'],
  ])('%s -> %s', (raw, expected) => {
    expect(displayCompanyName(raw)).toBe(expected);
  });
});
