import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { CompanyFinancialsResponse } from '@erp/types';
import { getFinancials } from '@/lib/services/financialDataService';
import { getCompanyRecentChanges } from '@/lib/services/researchEventFeedService';
import { EmptyPanel } from '@/components/enterprise/ui';
import { FiledFigures } from '@/components/company/FiledFigures';
import { PriceRange } from '@/components/company/PriceRange';
import { loadCompanyOverview } from '@/lib/services/companyOverviewCache';
import { RecentChangesPanel } from '@/components/company/RecentChangesPanel';
import { IntegrityPanel } from '@/components/company/integrity/IntegrityPanel';
import { FinancialsWorkspace } from '@/components/company/financials/FinancialsWorkspace';

export const dynamic = 'force-dynamic';

interface CompanyPageProps {
  params: { ticker: string };
}

export async function generateMetadata({ params }: CompanyPageProps): Promise<Metadata> {
  return { title: `${params.ticker.toUpperCase()} · Atlas Enterprise` };
}

export default async function CompanyPage({ params }: CompanyPageProps) {
  const ticker = params.ticker.toUpperCase();
  let overview;
  try {
    overview = await loadCompanyOverview(params.ticker);
  } catch {
    // Provider unreachable and nothing cached to fall back on — distinct
    // from "ticker doesn't exist," so this isn't a 404.
    overview = undefined;
  }

  if (overview === null) {
    notFound();
  }

  if (!overview) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 text-center">
        <h1 className="text-ink font-serif text-2xl">Data temporarily unavailable</h1>
        <p className="text-ink/60 mt-2">
          We couldn&apos;t reach the data provider for {params.ticker.toUpperCase()}. Please try
          again shortly.
        </p>
      </main>
    );
  }

  let financials: CompanyFinancialsResponse | undefined;
  try {
    financials = await getFinancials(params.ticker, 'annual');
  } catch {
    // Independent data source from the FMP-backed overview above — a
    // failure here shouldn't 404 or blank out the rest of the page.
    financials = undefined;
  }

  const recentChanges = await getCompanyRecentChanges(params.ticker);

  return (
    <main className="mx-auto max-w-6xl px-6 pb-16 pt-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        {financials && financials.periods.some((p) => p.periodType === 'annual') ? (
          <FiledFigures periods={financials.periods} />
        ) : (
          <EmptyPanel title="No annual filings loaded">
            Atlas could not load annual statements for {ticker} from SEC EDGAR. Reload the page to
            try again.
          </EmptyPanel>
        )}
        <RecentChangesPanel ticker={ticker} changes={recentChanges} />
      </div>
      {overview.yearLow !== null && overview.yearHigh !== null && (
        <PriceRange overview={overview} />
      )}
      <FinancialsWorkspace ticker={ticker} initialAnnualData={financials} />
      <IntegrityPanel ticker={ticker} />
    </main>
  );
}
