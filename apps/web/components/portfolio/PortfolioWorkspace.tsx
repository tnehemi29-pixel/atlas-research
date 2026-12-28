'use client';

import { PageHeader } from '@/components/enterprise/ui';
import { useState } from 'react';
import {
  fetchPortfolio,
  fetchPortfolioAnalytics,
  type PortfolioAnalyticsResponse,
  type PortfolioDetailResponse,
} from '@/lib/api/portfolio';
import { PortfolioSummary } from './PortfolioSummary';
import { HoldingsTable } from './HoldingsTable';
import { AllocationSection } from './AllocationSection';
import { FundamentalsSection } from './FundamentalsSection';
import { ValuationMonitorSection } from './ValuationMonitorSection';

export function PortfolioWorkspace({
  initialDetail,
  initialAnalytics,
}: {
  initialDetail: PortfolioDetailResponse;
  initialAnalytics: PortfolioAnalyticsResponse;
}) {
  const [detail, setDetail] = useState(initialDetail);
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [refreshing, setRefreshing] = useState(false);

  async function handleChanged() {
    setRefreshing(true);
    try {
      const [freshDetail, freshAnalytics] = await Promise.all([
        fetchPortfolio(),
        fetchPortfolioAnalytics(),
      ]);
      setDetail(freshDetail);
      setAnalytics(freshAnalytics);
    } finally {
      setRefreshing(false);
    }
  }

  const empty = detail.holdings.length === 0;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        title={
          detail.portfolio.name === 'Personal Portfolio' ? 'Your portfolio' : detail.portfolio.name
        }
        aside={refreshing && <span className="text-ink/70 text-sm">Refreshing…</span>}
      >
        Positions you enter by hand; Atlas is not connected to a brokerage. See{' '}
        <a href="/portfolio/methodology" className="text-accent font-medium hover:underline">
          how portfolio calculations work
        </a>
        .
      </PageHeader>

      <div className="space-y-10">
        {!empty && <PortfolioSummary summary={detail.summary} />}
        <HoldingsTable holdings={detail.holdings} onChanged={handleChanged} />
        {!empty && (
          <>
            <AllocationSection
              sectorAllocation={analytics.sectorAllocation}
              industryAllocation={analytics.industryAllocation}
            />
            <FundamentalsSection fundamentals={analytics.weightedFundamentals} />
            <ValuationMonitorSection rows={analytics.valuationMonitor} />
          </>
        )}
      </div>
    </main>
  );
}
