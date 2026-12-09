import { describe, expect, it } from 'vitest';
import type { SecCompanyFacts, SecXbrlFact } from '@/lib/providers/secEdgar';
import { normalizeCompanyFacts } from './normalize';
import { toBalanceSheetInput } from './persist';

function instant(end: string, val: number): SecXbrlFact {
  return { end, val, accn: 'FIX-1', form: '10-K', filed: '2025-02-15' };
}

function facts(balance: Record<string, number>): SecCompanyFacts {
  const usGaap: SecCompanyFacts['facts']['us-gaap'] = {
    Revenues: {
      units: {
        USD: [
          {
            start: '2024-01-01',
            end: '2024-12-31',
            val: 1_000,
            accn: 'FIX-1',
            form: '10-K',
            filed: '2025-02-15',
          },
        ],
      },
    },
  };
  for (const [tag, val] of Object.entries(balance)) {
    usGaap[tag] = { units: { USD: [instant('2024-12-31', val)] } };
  }
  return { cik: 1, entityName: 'Fixture Co.', facts: { 'us-gaap': usGaap } };
}

function balanceSheetOf(balance: Record<string, number>) {
  const [period] = normalizeCompanyFacts(facts(balance));
  if (!period) throw new Error('no period');
  return toBalanceSheetInput(period);
}

describe('equity-bridge balance sheet items from XBRL', () => {
  it('maps minority interest, preferred stock and equity-method investments', () => {
    const bs = balanceSheetOf({
      MinorityInterest: 250,
      PreferredStockValue: 400,
      EquityMethodInvestments: 150,
    });
    expect(bs.noncontrollingInterest).toBe(250);
    expect(bs.preferredStock).toBe(400);
    expect(bs.equityMethodInvestments).toBe(150);
  });

  it('uses the tagged lease totals when the filer reports them', () => {
    const bs = balanceSheetOf({
      OperatingLeaseLiability: 1_000,
      OperatingLeaseLiabilityCurrent: 1, // ignored: the total wins
      OperatingLeaseLiabilityNoncurrent: 1,
      FinanceLeaseLiability: 300,
    });
    expect(bs.operatingLeaseLiabilities).toBe(1_000);
    expect(bs.financeLeaseLiabilities).toBe(300);
  });

  it('adds current and noncurrent parts when only the parts are tagged', () => {
    // 120 + 880 = 1,000 and 40 + 260 = 300
    const bs = balanceSheetOf({
      OperatingLeaseLiabilityCurrent: 120,
      OperatingLeaseLiabilityNoncurrent: 880,
      FinanceLeaseLiabilityCurrent: 40,
      FinanceLeaseLiabilityNoncurrent: 260,
    });
    expect(bs.operatingLeaseLiabilities).toBe(1_000);
    expect(bs.financeLeaseLiabilities).toBe(300);
  });

  it('leaves the total null when only one part is tagged, rather than understating it', () => {
    const bs = balanceSheetOf({ OperatingLeaseLiabilityNoncurrent: 880 });
    expect(bs.operatingLeaseLiabilities).toBeNull();
  });

  it('reports null, not zero, when nothing is tagged', () => {
    const bs = balanceSheetOf({});
    expect(bs.noncontrollingInterest).toBeNull();
    expect(bs.preferredStock).toBeNull();
    expect(bs.equityMethodInvestments).toBeNull();
    expect(bs.operatingLeaseLiabilities).toBeNull();
    expect(bs.financeLeaseLiabilities).toBeNull();
  });
});
