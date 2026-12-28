import { describe, expect, it } from 'vitest';
import { enumLabel } from './enumLabel';

describe('enumLabel', () => {
  it('turns stored enum values into sentence case', () => {
    expect(enumLabel('NOT_CHECKED')).toBe('Not checked');
    expect(enumLabel('CRITICAL')).toBe('Critical');
    expect(enumLabel('High')).toBe('High');
    expect(enumLabel('')).toBe('');
  });
});
