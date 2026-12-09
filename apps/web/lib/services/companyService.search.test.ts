import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/providers/fmp', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/providers/fmp')>();
  return { ...actual, searchCompaniesFmp: vi.fn() };
});
vi.mock('@/lib/providers/secEdgar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/providers/secEdgar')>();
  return { ...actual, searchSecTickers: vi.fn() };
});

import { ProviderNotConfiguredError, searchCompaniesFmp } from '@/lib/providers/fmp';
import { searchSecTickers } from '@/lib/providers/secEdgar';
import { searchCompanies } from './companyService';

describe('searchCompanies fallback', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('falls back to the SEC ticker list when the market-data provider is not configured', async () => {
    vi.mocked(searchCompaniesFmp).mockRejectedValue(new ProviderNotConfiguredError());
    vi.mocked(searchSecTickers).mockResolvedValue([{ ticker: 'ZZFB', name: 'Fallback Co' }]);
    expect(await searchCompanies('zzfb-unique-1')).toEqual([
      { ticker: 'ZZFB', name: 'Fallback Co', exchange: null, industry: null },
    ]);
  });

  it('does not swallow unexpected errors', async () => {
    vi.mocked(searchCompaniesFmp).mockRejectedValue(new TypeError('bug'));
    await expect(searchCompanies('zzfb-unique-2')).rejects.toThrow('bug');
  });
});
