import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safeNext';

describe('safeNextPath', () => {
  it('accepts plain relative paths', () => {
    expect(safeNextPath('/retail/company/AAPL', '/dashboard')).toBe('/retail/company/AAPL');
  });
  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'retail',
    '/a\nb',
  ])('falls back for %j', (raw) => {
    expect(safeNextPath(raw, '/dashboard')).toBe('/dashboard');
  });
});
