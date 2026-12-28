import type { Metadata } from 'next';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import {
  getResearchNoteDetail,
  ResearchNoteNotFoundError,
} from '@/lib/services/researchNoteService';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { CommentsPanel } from '@/components/workspace/CommentsPanel';
import { formatUpdatedAt } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Research note · Atlas Research' };

export default async function NoteDetailPage({
  params,
}: {
  params: { id: string; noteId: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  let note;
  try {
    note = await getResearchNoteDetail(user.id, params.id, params.noteId);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError || error instanceof ResearchNoteNotFoundError)
      notFound();
    throw error;
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            {note.company && (
              <Link
                href={`/company/${note.company.ticker}`}
                className="text-accent text-sm font-medium hover:underline"
              >
                {note.company.ticker}
              </Link>
            )}
            {note.tags.map((tag) => (
              <span
                key={tag}
                className="text-ink/60 rounded bg-black/5 px-1.5 py-0.5 text-xs font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            {note.title}
          </h1>
          <p className="text-ink/60 mt-1 text-xs">
            {note.author.name ?? note.author.email} ·{' '}
            {formatUpdatedAt(note.createdAt.toISOString())}
          </p>
        </header>
        <WorkspaceNav workspaceId={params.id} active="notes" />
      </div>

      <p className="text-ink mt-6 whitespace-pre-wrap text-sm">{note.content}</p>

      {note.sources.length > 0 && (
        <section className="mt-6">
          <h2 className="text-ink font-serif text-xl font-semibold">Sources</h2>
          <ul className="mt-2 space-y-1">
            {note.sources.map((source) => (
              <li key={source.id} className="text-ink/70 text-sm">
                · {source.sourceLabel}{' '}
                <span className="text-ink/60 text-xs">({source.sourceType})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <CommentsPanel workspaceId={params.id} parentType="RESEARCH_NOTE" parentId={note.id} />
    </main>
  );
}
