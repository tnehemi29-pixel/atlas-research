'use client';

import { EmptyPanel, PageHeader, primaryButton } from '@/components/enterprise/ui';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  fetchCompanyIntegritySnapshot,
  type GlobalIntegrityDashboardRowResponse,
  type ResearchIntegrityStatusValue,
} from '@/lib/api/integrity';
import { needsAttention, plainDetail } from '@/lib/integrity/dashboardRows';
import {
  DIMENSION_LABELS,
  RESEARCH_INTEGRITY_STATUS_LABELS,
  RESEARCH_INTEGRITY_STATUS_STYLE,
} from '@/lib/utils/integrityDisplay';
import { formatUpdatedAt } from '@/lib/utils/format';

const STATUS_GROUP_ORDER: ResearchIntegrityStatusValue[] = [
  'CRITICAL',
  'SIGNIFICANT_ISSUES',
  'REVIEW_REQUIRED',
  'MINOR_ISSUES',
  'VERIFIED',
];

type DimensionKey = keyof typeof DIMENSION_LABELS;
const DIMENSIONS = Object.keys(DIMENSION_LABELS) as DimensionKey[];

/**
 * Spec section 20 — the global integrity dashboard: companies grouped by
 * status, filterable by category, each with what was found. Loads only
 * already-computed snapshots (see getGlobalIntegrityDashboard's own doc
 * comment); "Check again" recomputes the listed companies one at a time, and
 * only when someone asks.
 */
export function IntegrityDashboardWorkspace({
  initialRows,
}: {
  initialRows: GlobalIntegrityDashboardRowResponse[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [dimensionFilter, setDimensionFilter] = useState<DimensionKey | 'all'>('all');
  const [checking, setChecking] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<string[]>([]);

  const flagged = (key: DimensionKey) =>
    rows.filter((row) => needsAttention(row.dimensions[key].status));
  const filtered = dimensionFilter === 'all' ? rows : flagged(dimensionFilter);

  const grouped = useMemo(
    () =>
      STATUS_GROUP_ORDER.map((status) => ({
        status,
        rows: filtered
          .filter((row) => row.status === status)
          .sort((a, b) => a.name.localeCompare(b.name)),
      })).filter((group) => group.rows.length > 0),
    [filtered],
  );

  async function checkAgain() {
    const targets = filtered;
    const errors: string[] = [];
    setFailed([]);
    for (const [i, target] of targets.entries()) {
      setChecking({ done: i, total: targets.length });
      try {
        const s = await fetchCompanyIntegritySnapshot(target.ticker, { refresh: true });
        setRows((prev) =>
          prev.map((row) =>
            row.companyId === target.companyId
              ? {
                  ...row,
                  status: s.status,
                  dimensions: s.dimensions,
                  openIssueCount: s.openIssueCount,
                  criticalIssueCount: s.criticalIssueCount,
                  computedAt: s.computedAt,
                }
              : row,
          ),
        );
      } catch {
        errors.push(target.ticker);
      }
    }
    setFailed(errors);
    setChecking(null);
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        title="Research integrity"
        aside={
          filtered.length > 0 && (
            <button
              type="button"
              onClick={() => void checkAgain()}
              disabled={checking !== null}
              className={primaryButton}
            >
              {checking ? `Checking ${checking.done + 1} of ${checking.total}…` : 'Check again'}
            </button>
          )
        }
      >
        Whether each company&apos;s data is complete, consistent and current, with the ones that
        need the most attention first. A company appears here once its page has been opened.
      </PageHeader>

      {failed.length > 0 && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          Couldn&apos;t check {failed.join(', ')}. The earlier result is still shown.
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyPanel title="Nothing checked yet">
          Open any company&apos;s page and Atlas runs its first integrity check.
        </EmptyPanel>
      ) : (
        <>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Show companies flagged for"
          >
            {(['all', ...DIMENSIONS] as const).map((key) => {
              const active = dimensionFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDimensionFilter(key)}
                  className={`focus-visible:outline-accent rounded-lg border px-3 py-1.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 ${active ? 'border-accent bg-accent-soft text-accent' : 'border-ink/15 bg-paper text-ink/70 hover:text-ink'}`}
                >
                  {key === 'all' ? 'All' : DIMENSION_LABELS[key]}{' '}
                  <span className="tabular-nums opacity-80">
                    {key === 'all' ? rows.length : flagged(key).length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 space-y-8">
            {grouped.map((group) => (
              <section key={group.status}>
                <h2 className="flex items-center gap-2.5">
                  <span
                    className={`rounded border px-2 py-0.5 text-sm font-semibold ${RESEARCH_INTEGRITY_STATUS_STYLE[group.status]}`}
                  >
                    {RESEARCH_INTEGRITY_STATUS_LABELS[group.status]}
                  </span>
                  <span className="text-ink/60 text-sm">
                    {group.rows.length} compan{group.rows.length === 1 ? 'y' : 'ies'}
                  </span>
                </h2>
                <ul className="border-ink/10 bg-paper divide-ink/10 mt-3 divide-y overflow-hidden rounded-xl border">
                  {group.rows.map((row) => (
                    <CompanyRow key={row.companyId} row={row} />
                  ))}
                </ul>
              </section>
            ))}
            {filtered.length === 0 && (
              <p className="border-ink/10 bg-paper text-ink/70 rounded-xl border p-6 text-sm">
                No company has a problem in this category.
              </p>
            )}
          </div>
        </>
      )}
    </main>
  );
}

function CompanyRow({ row }: { row: GlobalIntegrityDashboardRowResponse }) {
  const problems = DIMENSIONS.filter((key) => needsAttention(row.dimensions[key].status));
  return (
    <li>
      <Link
        href={`/company/${row.ticker}`}
        className="hover:bg-accent-soft/50 focus-visible:outline-accent grid gap-x-8 gap-y-2 px-5 py-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 sm:grid-cols-[14rem_minmax(0,1fr)]"
      >
        <div className="min-w-0">
          <p className="text-ink font-semibold">
            {row.name} <span className="text-ink/60 text-sm font-normal">{row.ticker}</span>
          </p>
          <p className="text-ink/60 mt-0.5 text-xs" suppressHydrationWarning>
            Checked {formatUpdatedAt(row.computedAt)}
          </p>
        </div>
        {problems.length > 0 ? (
          <dl className="space-y-1 text-sm">
            {problems.map((key) => (
              <div key={key}>
                <dt className="text-ink inline font-medium">{DIMENSION_LABELS[key]}: </dt>
                <dd className="text-ink/70 inline">{plainDetail(row.dimensions[key].detail)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-ink/70 text-sm">No problems found in the checks that ran.</p>
        )}
      </Link>
    </li>
  );
}
