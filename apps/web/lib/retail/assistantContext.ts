import type { RetailCompanyData } from './companyData';
import { annualPeriods } from './insights';
import { runRetailScenarios } from './scenarios';
import { runReverseDcf } from '@/lib/valuation/reverseDcf';
import { formatCompactCurrency } from '@/lib/utils/format';

/**
 * The only data the Retail assistant sees. Every entry has an id the model
 * must cite, a label and a value already formatted for reading. Values are
 * copied from the same computations the pages show (filings, the shared DCF
 * engine, the reverse-DCF solver, the risk rules); nothing is computed here
 * that the user can't also see on screen.
 */

export type AssistantSourceKind = 'filing' | 'valuation' | 'believe' | 'risk' | 'company';

export interface AssistantSource {
  id: string;
  kind: AssistantSourceKind;
  label: string;
  value: string;
}

export interface RetailAssistantContext {
  ticker: string;
  companyName: string;
  sources: AssistantSource[];
  /** Plain statements about what is NOT available, so the model can say so. */
  gaps: string[];
}

const pct = (x: number | null) =>
  x === null || !Number.isFinite(x) ? null : `${(x * 100).toFixed(1)}%`;
const money = (x: number | null) => (x === null ? null : formatCompactCurrency(x));
const price = (x: number | null) => (x === null ? null : `$${x.toFixed(2)}`);

const STATEMENT_LINES: Array<{
  key: string;
  label: string;
  get: (p: ReturnType<typeof annualPeriods>[number]) => number | null;
}> = [
  { key: 'revenue', label: 'Revenue', get: (p) => p.incomeStatement.revenue },
  {
    key: 'operatingIncome',
    label: 'Operating income',
    get: (p) => p.incomeStatement.operatingIncome,
  },
  { key: 'netIncome', label: 'Net income', get: (p) => p.incomeStatement.netIncome },
  {
    key: 'operatingCashFlow',
    label: 'Operating cash flow',
    get: (p) => p.cashFlow.operatingCashFlow,
  },
  { key: 'capex', label: 'Capital expenditures', get: (p) => p.cashFlow.capex },
  { key: 'freeCashFlow', label: 'Free cash flow', get: (p) => p.cashFlow.freeCashFlow },
  { key: 'cash', label: 'Cash and equivalents', get: (p) => p.balanceSheet.cashAndEquivalents },
  { key: 'longTermDebt', label: 'Long-term debt', get: (p) => p.balanceSheet.longTermDebt },
];

export function buildRetailAssistantContext(
  data: RetailCompanyData,
  maxYears = 5,
): RetailAssistantContext {
  const sources: AssistantSource[] = [];
  const gaps: string[] = [];
  const ticker = data.overview.ticker;
  const add = (id: string, kind: AssistantSourceKind, label: string, value: string | null) => {
    if (value !== null) sources.push({ id, kind, label, value });
  };

  add('company:profile', 'company', 'Company', `${data.overview.name} (${ticker})`);
  if (data.overview.sector || data.overview.industry) {
    add(
      'company:sector',
      'company',
      'Sector / industry',
      [data.overview.sector, data.overview.industry].filter(Boolean).join(' / '),
    );
  }
  if (data.overview.price !== null) {
    add('company:price', 'company', 'Share price', price(data.overview.price));
    add('company:marketCap', 'company', 'Market capitalization', money(data.overview.marketCap));
  } else {
    gaps.push(
      'No current share price or market value is available (no market-data source is connected).',
    );
  }

  const years = annualPeriods(data.financials?.periods ?? []).slice(-maxYears);
  if (years.length === 0) gaps.push('No annual financial statements are available.');
  for (const p of years) {
    const filing = p.filingType
      ? ` (${p.filingType}${p.filingDate ? `, filed ${p.filingDate.slice(0, 10)}` : ''})`
      : '';
    for (const line of STATEMENT_LINES) {
      add(
        `fin:FY${p.fiscalYear}:${line.key}`,
        'filing',
        `${line.label}, FY${p.fiscalYear}${filing}`,
        money(line.get(p)),
      );
    }
  }

  for (const m of data.metrics) {
    if (m.value === null) continue;
    const value =
      m.format === 'currency'
        ? money(m.value)
        : m.format === 'percent'
          ? pct(m.value)
          : `${m.value.toFixed(1)}x`;
    add(`metric:${m.key}`, 'filing', `${m.label}${m.basis ? ` (${m.basis})` : ''}`, value);
  }

  if (data.historicals.length > 0) {
    const set = runRetailScenarios(data);
    const base = set.base;
    if (base.isValid) {
      add(
        'val:base',
        'valuation',
        'DCF base-case value per share (default assumptions)',
        price(base.impliedSharePrice),
      );
      add(
        'val:bear',
        'valuation',
        'DCF bear-case value per share',
        price(set.bear.impliedSharePrice),
      );
      add(
        'val:bull',
        'valuation',
        'DCF bull-case value per share',
        price(set.bull.impliedSharePrice),
      );
      add(
        'val:wacc',
        'valuation',
        'Discount rate (WACC) used in the base case',
        pct(base.wacc.wacc.value),
      );
      add(
        'val:terminalGrowth',
        'valuation',
        'Long-run growth used in the base case',
        pct(data.assumptions.terminalValue.perpetuityGrowthRate),
      );
      add(
        'val:forecastYears',
        'valuation',
        'Forecast length',
        `${data.assumptions.forecastYears} years`,
      );
      const ev = base.enterpriseValue;
      const tv = base.terminalValue.presentValue;
      if (ev && tv !== null)
        add(
          'val:terminalShare',
          'valuation',
          'Share of DCF value from after the forecast',
          pct(tv / ev),
        );
      if (base.upsideDownside !== null)
        add(
          'val:upside',
          'valuation',
          'Base-case value versus share price',
          pct(base.upsideDownside),
        );
    } else {
      gaps.push('The DCF model could not produce a value with the available data.');
    }

    const wyhtb = runReverseDcf({
      historicals: data.historicals,
      marketData: data.marketData,
      assumptions: {
        ...data.assumptions,
        terminalValue: { ...data.assumptions.terminalValue, method: 'perpetuityGrowth' },
      },
    });
    if (wyhtb.blockedReason) {
      gaps.push(`What You Have to Believe is unavailable: ${wyhtb.blockedReason}`);
    } else {
      const names: Record<string, string> = {
        revenueGrowth: 'Revenue growth per year implied by the share price',
        operatingMargin: 'Operating margin implied by the share price',
        wacc: 'Annual return implied by the share price',
        terminalGrowth: 'Long-run growth implied by the share price',
      };
      for (const i of wyhtb.implied) {
        const value =
          i.impliedValue !== null
            ? pct(i.impliedValue)
            : `outside the range tested (${pct(i.searchRange[0])} to ${pct(i.searchRange[1])}); needed value is ${i.outOfRange} that range`;
        add(
          `wyhtb:${i.driver}`,
          'believe',
          `${names[i.driver]} (other assumptions at base case)`,
          value,
        );
      }
    }
  }

  for (const r of data.risks) {
    add(
      `risk:${r.key}`,
      'risk',
      `Risk check: ${r.title} (${r.severity})`,
      `${r.detail} Rule: ${r.rule}`,
    );
  }
  if (data.risks.length === 0)
    add('risk:none', 'risk', 'Risk checks', 'None of the rule-based risk checks fired.');

  return { ticker, companyName: data.overview.name, sources, gaps };
}

export function validSourceIds(context: RetailAssistantContext): Set<string> {
  return new Set(context.sources.map((s) => s.id));
}
