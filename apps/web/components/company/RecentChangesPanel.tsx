import { enumLabel } from '@/lib/utils/enumLabel';
import Link from 'next/link';
import type { CompanyTimelineEventResponse } from '@/lib/api/researchEvents';
import { formatDate } from '@/lib/utils/format';
import {
  MATERIALITY_STYLE,
  RESEARCH_EVENT_CATEGORY_LABELS,
} from '@/lib/utils/researchEventDisplay';

/** The company overview page's "Recent Changes" panel (spec section 22) —
 * a trimmed pointer into the full Research Timeline, not a duplicate of it. */
export function RecentChangesPanel({
  ticker,
  changes,
}: {
  ticker: string;
  changes: CompanyTimelineEventResponse[];
}) {
  return (
    <section className="border-ink/10 bg-paper rounded-xl border px-6 py-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-ink font-serif text-xl font-semibold">Recent changes</h2>
        <Link
          href={`/company/${ticker}/timeline`}
          className="text-accent text-sm font-semibold hover:underline"
        >
          Full timeline →
        </Link>
      </div>

      {changes.length === 0 ? (
        <p className="text-ink/60 mt-2 text-sm">No research events detected for {ticker} yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-black/5">
          {changes.map((event) => (
            <li key={event.id} className="py-2.5">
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
              <p className="text-ink mt-1 text-sm font-medium">{event.title}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
