import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { buildFinancialSeries } from '@/lib/retail/financialSeries';
import { RetailFinancialCharts } from '@/components/retail/RetailFinancialCharts';
import { Card, CardTitle, EmptyState, formatPct, SourceNote, Termed } from '@/components/retail/ui';
import type { GlossaryKey } from '@/lib/retail/glossary';
import { formatCompactCurrency } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

const ROWS: Array<{
  key: keyof Omit<import('@/lib/retail/financialSeries').FinancialSeriesRow, 'year' | 'filing'>;
  label: string;
  pct?: boolean;
  learn: GlossaryKey;
}> = [
  { key: 'revenue', label: 'Revenue', learn: 'revenue' },
  { key: 'netIncome', label: 'Net income', learn: 'netIncome' },
  { key: 'grossMargin', label: 'Gross margin', pct: true, learn: 'grossMargin' },
  { key: 'operatingMargin', label: 'Operating margin', pct: true, learn: 'operatingMargin' },
  { key: 'netMargin', label: 'Net margin', pct: true, learn: 'netMargin' },
  { key: 'operatingCashFlow', label: 'Operating cash flow', learn: 'operatingCashFlow' },
  { key: 'capex', label: 'Capital spending', learn: 'capex' },
  { key: 'freeCashFlow', label: 'Free cash flow', learn: 'freeCashFlow' },
  { key: 'totalDebt', label: 'Total debt', learn: 'totalDebt' },
  { key: 'cash', label: 'Cash', learn: 'cash' },
];

export default async function RetailFinancialsPage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status !== 'ok') return null;
  const rows = buildFinancialSeries(result.data.financials?.periods ?? []);
  if (rows.length === 0) {
    return (
      <EmptyState title="No annual filings found">
        There are no annual statements to chart yet.
      </EmptyState>
    );
  }
  const recent = rows.slice(-5);

  return (
    <div className="space-y-6">
      <RetailFinancialCharts rows={rows} />
      <Card>
        <CardTitle>Last {recent.length} years</CardTitle>
        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full min-w-[560px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-4 font-medium">&nbsp;</th>
                {recent.map((r) => (
                  <th key={r.year} className="py-2 pl-4 text-right font-medium">
                    {r.year}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.key} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-normal text-slate-600">
                    <Termed term={row.learn}>{row.label}</Termed>
                  </th>
                  {recent.map((r) => (
                    <td key={r.year} className="py-2 pl-4 text-right">
                      {row.pct ? formatPct(r[row.key]) : formatCompactCurrency(r[row.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote>
          From annual reports filed with the SEC
          {recent[recent.length - 1]?.filing
            ? ` (latest: ${recent[recent.length - 1]!.filing})`
            : ''}
          . A dash means the company did not report the line in a form Atlas could read.
        </SourceNote>
      </Card>
    </div>
  );
}
