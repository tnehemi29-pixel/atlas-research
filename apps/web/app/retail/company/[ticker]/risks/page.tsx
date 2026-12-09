import { getCurrentUser } from '@/lib/auth/session';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { RiskList } from '@/components/retail/RiskList';
import { ModelIssues } from '@/components/retail/ModelIssues';
import { Card, CardTitle, SourceNote } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';

export default async function RetailRisksPage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const result = await loadRetailCompany(params.ticker, user?.id ?? null);
  if (result.status !== 'ok') return null;
  const { risks, fitIssues } = result.data;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle>Risk checks from the filings</CardTitle>
        {risks.length > 0 ? (
          <RiskList risks={risks} showRule />
        ) : (
          <p className="text-sm text-slate-600">
            None of the checks below fired on the latest filings.
          </p>
        )}
        <SourceNote>
          Each check is a fixed rule applied to the company&apos;s reported numbers, and the rule is
          printed under each flag. These checks can&apos;t see risks that don&apos;t show up in the
          financials, such as competition, lawsuits or management changes. Read the risk factors in
          the annual report too.
        </SourceNote>
      </Card>
      <Card>
        <CardTitle>What Atlas checks</CardTitle>
        <ul className="space-y-2 text-sm text-slate-600">
          <li>Falling revenue</li>
          <li>Negative free cash flow</li>
          <li>Shrinking operating margin</li>
          <li>High debt relative to earnings</li>
          <li>Weak interest coverage</li>
          <li>Share count growth (dilution)</li>
          <li>Net losses</li>
          <li>Out-of-date data</li>
        </ul>
        {fitIssues.length > 0 && (
          <div className="mt-4">
            <ModelIssues title="Valuation caveats" issues={fitIssues} />
          </div>
        )}
      </Card>
    </div>
  );
}
