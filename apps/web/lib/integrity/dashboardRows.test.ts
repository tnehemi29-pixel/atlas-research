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
  it('says once that no debt is reported', () => {
    expect(
      plainDetail(
        'Total debt is unavailable — provide a value (0 if the company is genuinely debt-free) to compute equity value. WACC could not be calculated — total debt is unavailable; provide a value (0 if the company is genuinely debt-free) to continue.',
      ),
    ).toBe('No debt is reported in its filings. Enter 0 if it has none.');
  });
  it('rewords missing borrowing rates and peers', () => {
    expect(
      plainDetail(
        'Analyst assumption required — historical cost of debt is unavailable in the latest filing (interest expense is not broken out). Enter a sourced pre-tax cost-of-debt assumption to complete WACC.',
      ),
    ).toMatch(/^Needs a borrowing rate from you/);
    expect(
      plainDetail(
        '2 peer(s) are missing core comps data and will show partial or Not Meaningful multiples: SAP, SONY.',
      ),
    ).toBe('2 peers lack full figures: SAP, SONY.');
  });
  it('shortens large figures and leaves other text as stored', () => {
    expect(plainDetail('X does not reconcile: reported 111,695,000,000 vs. expected 5.')).toBe(
      'X does not reconcile: reported 111.7B vs. expected 5.',
    );
  });
});
