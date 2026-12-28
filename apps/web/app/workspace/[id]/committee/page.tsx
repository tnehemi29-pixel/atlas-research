import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getWorkspaceDetail, WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import { listCommitteeSubmissions } from '@/lib/services/committeeReviewService';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Investment committee · Atlas Research' };

/** Spec section 20 — Investment Committee Review, the workspace-wide queue. */
export default async function CommitteePage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  try {
    await getWorkspaceDetail(user.id, params.id);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) redirect('/workspace');
    throw error;
  }

  const submissions = await listCommitteeSubmissions(user.id, params.id);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            Investment committee
          </h1>
          <p className="text-ink/60 mt-2 text-sm">
            Cases submitted for committee review — reactions are internal review signals, never an
            automatic recommendation.
          </p>
        </header>
        <WorkspaceNav workspaceId={params.id} active="committee" />
      </div>

      {submissions.length === 0 ? (
        <p className="text-ink/60 mt-8 text-sm">
          No investment cases are currently submitted for committee review in this workspace.
        </p>
      ) : (
        <ul className="border-ink/10 mt-6 divide-y divide-black/5 rounded-xl border">
          {submissions.map((c) => (
            <li key={c.id}>
              <Link
                href={`/workspace/${params.id}/committee/${c.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-black/[0.02]"
              >
                <div>
                  <span className="text-accent text-sm font-medium">{c.company.ticker}</span>
                  <span className="text-ink/70 ml-2 text-sm">{c.company.name}</span>
                  <p className="text-ink/60 mt-0.5 text-xs">
                    Owner: {c.user.name ?? c.user.email} · {c.horizon} ·{' '}
                    {c._count.committeeReactions} reaction(s)
                  </p>
                </div>
                <span className="text-ink/60 text-xs">
                  {c.committeeSubmittedAt
                    ? formatUpdatedAt(c.committeeSubmittedAt.toISOString())
                    : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
