import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import {
  getWorkspaceDetail,
  listWorkspaceMembers,
  WorkspaceNotFoundError,
} from '@/lib/services/workspaceService';
import { listResearchMeetings } from '@/lib/services/researchMeetingService';
import { canManageMeeting } from '@/lib/workspace/permissions';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { MeetingsWorkspace } from '@/components/workspace/MeetingsWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Research meetings · Atlas Research' };

/** Spec section 21 — Research Meetings. */
export default async function MeetingsPage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  let workspace;
  try {
    workspace = await getWorkspaceDetail(user.id, params.id);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) redirect('/workspace');
    throw error;
  }

  const [meetings, members] = await Promise.all([
    listResearchMeetings(user.id, params.id),
    listWorkspaceMembers(user.id, params.id),
  ]);
  const serialized = meetings.map((m) => ({
    ...m,
    date: m.date.toISOString(),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            Research meetings
          </h1>
        </header>
        <WorkspaceNav workspaceId={params.id} active="meetings" />
      </div>
      <MeetingsWorkspace
        workspaceId={params.id}
        initialMeetings={serialized}
        members={members.map((m) => ({ id: m.user.id, name: m.user.name, email: m.user.email }))}
        canCreate={canManageMeeting(workspace.myRole)}
      />
    </main>
  );
}
