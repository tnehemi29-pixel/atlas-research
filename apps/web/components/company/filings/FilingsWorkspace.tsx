'use client';

import { SectionHeader } from '@/components/enterprise/ui';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { FilingListItem } from '@/lib/api/filings';
import { FilingFilters, type PeriodFilter } from './FilingFilters';
import { FilingCard } from './FilingCard';
import { ResearchTimeline } from './ResearchTimeline';

const ANNUAL_TYPES = new Set(['TEN_K', 'TWENTY_F']);
const QUARTERLY_TYPES = new Set(['TEN_Q']);

interface FilingsWorkspaceProps {
  ticker: string;
  initialFilings: FilingListItem[];
}

export function FilingsWorkspace({ ticker, initialFilings }: FilingsWorkspaceProps) {
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [materialOnly, setMaterialOnly] = useState(false);

  function toggleType(type: string) {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }

  const filtered = useMemo(() => {
    return initialFilings.filter((filing) => {
      if (selectedTypes.size > 0 && !selectedTypes.has(filing.filingType)) return false;
      if (periodFilter === 'annual' && !ANNUAL_TYPES.has(filing.filingType)) return false;
      if (periodFilter === 'quarterly' && !QUARTERLY_TYPES.has(filing.filingType)) return false;
      if (from && filing.filingDate < from) return false;
      if (to && filing.filingDate > to) return false;
      if (materialOnly && filing.importance === 'Low') return false;
      return true;
    });
  }, [initialFilings, selectedTypes, periodFilter, from, to, materialOnly]);

  return (
    <main className="mx-auto max-w-6xl px-6 pb-16 pt-8">
      <SectionHeader
        title="SEC filings"
        aside={
          <Link
            href={`/company/${ticker}/filings/methodology`}
            className="text-accent font-semibold hover:underline"
          >
            Methodology →
          </Link>
        }
      >
        {ticker}&apos;s filings, straight from SEC EDGAR, newest first. Open one to pull out its key
        sections and a cited analysis.
      </SectionHeader>

      <section className="mt-6">
        <FilingFilters
          selectedTypes={selectedTypes}
          onToggleType={toggleType}
          periodFilter={periodFilter}
          onPeriodFilterChange={setPeriodFilter}
          from={from}
          to={to}
          onFromChange={setFrom}
          onToChange={setTo}
          materialOnly={materialOnly}
          onMaterialOnlyChange={setMaterialOnly}
        />

        <div className="border-ink/10 bg-paper divide-ink/10 mt-4 divide-y rounded-xl border">
          {filtered.length === 0 ? (
            <div className="text-ink/60 p-6 text-center text-sm">
              No filings match the current filters.
            </div>
          ) : (
            filtered.map((filing) => <FilingCard key={filing.id} ticker={ticker} filing={filing} />)
          )}
        </div>
      </section>

      <details className="mt-8">
        <summary className="text-accent cursor-pointer text-sm font-semibold">
          Show these filings as a table
        </summary>
        <ResearchTimeline ticker={ticker} filings={filtered} />
      </details>
    </main>
  );
}
