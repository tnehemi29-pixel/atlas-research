import { describe, expect, it } from 'vitest';
import { needsAttention, plainDetail } from './dashboardRows';

describe('needsAttention', () => {
  it('ignores passed and never-checked categories', () => {
    expect((['OK', 'UNKNOWN', 'NEEDS_REVIEW', 'ERROR'] as const).filter(needsAttention)).toEqual([
      'NEEDS_REVIEW',
      'ERROR',
    ]);
  });
});

describe('plainDetail', () => {
  it('rewords missing market data', () => {
    expect(plainDetail('MARKET_DATA: freshness unknown — no timestamp is recorded.')).toBe(
      'No share price loaded yet.',
    );
    expect(
      plainDetail(
        'WACC could not be calculated — market capitalization is unavailable; provide a value to continue.',
      ),
    ).toBe('Needs a market cap before it can be valued.');
  });
  it('drops dataset codes and timestamps but keeps the date', () => {
    expect(plainDetail('SEC_FILINGS is stale (last known as of 2026-05-01T00:00:00.000Z).')).toBe(
      'Stale, last updated 2026-05-01.',
    );
  });
  it('leaves other details as stored', () => {
    expect(plainDetail('Data unavailable for FY2025: total debt.')).toBe(
      'Data unavailable for FY2025: total debt.',
    );
  });
});
