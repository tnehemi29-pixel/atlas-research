import { SectionHeader } from '@/components/enterprise/ui';
import Link from 'next/link';
import type { EarningsCallListItem } from '@/lib/api/earnings';
import { EarningsCallCard } from './EarningsCallCard';
import { EarningsTimeline } from './EarningsTimeline';

interface EarningsWorkspaceProps {
  ticker: string;
  calls: EarningsCallListItem[];
}

export function EarningsWorkspace({ ticker, calls }: EarningsWorkspaceProps) {
  const sorted = [...calls].sort(
    (a, b) => b.fiscalYear - a.fiscalYear || b.fiscalQuarter - a.fiscalQuarter,
  );

  return (
    <main className="mx-auto max-w-6xl px-6 pb-16 pt-8">
      <SectionHeader
        title="Earnings calls"
        aside={
          <Link
            href={`/company/${ticker}/earnings/methodology`}
            className="text-accent font-semibold hover:underline"
          >
            Methodology →
          </Link>
        }
      >
        {ticker}&apos;s quarterly calls. Pick a quarter to read management commentary, guidance and
        analyst questions next to the reported results.
      </SectionHeader>

      <section className="mt-6">
        <div className="border-ink/10 bg-paper divide-ink/10 divide-y rounded-xl border">
          {sorted.length === 0 ? (
            <div className="text-ink/60 p-6 text-center text-sm">No earnings calls found yet.</div>
          ) : (
            sorted.map((call) => <EarningsCallCard key={call.id} ticker={ticker} call={call} />)
          )}
        </div>
      </section>

      <EarningsTimeline ticker={ticker} calls={sorted} />
    </main>
  );
}
