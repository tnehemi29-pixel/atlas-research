'use client';

import { EmptyPanel, PageHeader } from '@/components/enterprise/ui';
import { useState } from 'react';
import Link from 'next/link';
import { unsaveReport, type SavedReportResponse } from '@/lib/api/savedReports';
import { formatUpdatedAt } from '@/lib/utils/format';

export function SavedReportsWorkspace({ initial }: { initial: SavedReportResponse[] }) {
  const [saved, setSaved] = useState(initial);

  async function handleUnsave(reportId: string) {
    setSaved((prev) => prev.filter((s) => s.researchReport.id !== reportId));
    await unsaveReport(reportId).catch(() => {});
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader title="Saved research reports">
        Reports you bookmarked. Everyone on Atlas sees the same report; only your bookmark is
        private.
      </PageHeader>

      {saved.length === 0 ? (
        <EmptyPanel
          title="No saved reports yet"
          action={{ href: '/watchlists', label: 'Open a watchlist' }}
        >
          Open a company, go to its Report tab and save a version. It will be listed here.
        </EmptyPanel>
      ) : (
        <ul className="border-ink/10 bg-paper divide-ink/10 divide-y rounded-xl border px-5">
          {saved.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-3">
              <div>
                <Link
                  href={`/company/${item.researchReport.company.ticker}/report`}
                  className="text-ink hover:text-accent font-medium"
                >
                  {item.researchReport.company.ticker}
                </Link>
                <span className="text-ink/60 ml-2 text-sm">v{item.researchReport.version}</span>
                <span className="text-ink/60 ml-2 text-xs">
                  saved {formatUpdatedAt(item.savedAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleUnsave(item.researchReport.id)}
                className="text-ink/60 text-sm hover:text-red-700"
              >
                Unsave
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
