'use client';

import { SectionHeader } from '@/components/enterprise/ui';
import { enumLabel } from '@/lib/utils/enumLabel';
import { useMemo, useState } from 'react';
import type { CompanyTimelineEventResponse } from '@/lib/api/researchEvents';
import { formatDate } from '@/lib/utils/format';
import {
  MATERIALITY_STYLE,
  RESEARCH_EVENT_CATEGORY_LABELS,
} from '@/lib/utils/researchEventDisplay';

type FilterKey = 'ALL' | 'SEC_FILING' | 'EARNINGS' | 'FINANCIAL' | 'VALUATION' | 'CORPORATE_EVENT';

const CHIPS: { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'SEC_FILING', label: 'SEC' },
  { key: 'EARNINGS', label: 'Earnings' },
  { key: 'FINANCIAL', label: 'Financial' },
  { key: 'VALUATION', label: 'Valuation' },
  { key: 'CORPORATE_EVENT', label: 'Corporate' },
];

/** A company's unified, global research-event history — every user sees
 * the same timeline (no read/unread state, no personalization; that lives
 * on the /research-feed page instead). Filtering is client-side against
 * the one already-fetched batch, same rationale as ResearchFeedWorkspace. */
export function CompanyTimelineWorkspace({
  ticker,
  initial,
}: {
  ticker: string;
  initial: CompanyTimelineEventResponse[];
}) {
  const [filter, setFilter] = useState<FilterKey>('ALL');

  const filtered = useMemo(
    () => (filter === 'ALL' ? initial : initial.filter((e) => e.category === filter)),
    [initial, filter],
  );

  return (
    <main className="mx-auto max-w-6xl px-6 pb-16 pt-8">
      <SectionHeader title="Research timeline">
        Every change Atlas has detected at {ticker}: filings, earnings, results, valuation moves and
        corporate events. What you have read is tracked in your{' '}
        <a href="/research-feed" className="text-accent font-medium hover:underline">
          research feed
        </a>
        .
      </SectionHeader>

      <div className="mt-5 flex flex-wrap gap-1.5">
        {CHIPS.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              filter === chip.key
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-ink/15 text-ink/60 hover:border-ink/30'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-ink/60 mt-8 text-sm">
          {initial.length === 0
            ? 'No research events detected for this company yet.'
            : 'No events match this filter.'}
        </p>
      ) : (
        <ul className="border-ink/10 bg-paper divide-ink/10 mt-6 divide-y rounded-xl border">
          {filtered.map((event) => (
            <li key={event.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded border px-1.5 py-0.5 text-xs font-semibold ${MATERIALITY_STYLE[event.materiality] ?? MATERIALITY_STYLE.LOW}`}
                >
                  {enumLabel(event.materiality)}
                </span>
                <span className="text-ink/60 rounded bg-black/5 px-1.5 py-0.5 text-xs font-medium">
                  {RESEARCH_EVENT_CATEGORY_LABELS[event.category] ?? event.category}
                </span>
                <span className="text-ink/60 text-xs">{formatDate(event.eventDate)}</span>
              </div>
              <p className="text-ink mt-1.5 text-sm font-medium">{event.title}</p>
              <p className="text-ink/60 mt-0.5 text-sm">{event.description}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
