import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import {
  getWorkspaceDetail,
  listWorkspaceMembers,
  WorkspaceNotFoundError,
} from '@/lib/services/workspaceService';
import { listResearchTasks } from '@/lib/services/researchTaskService';
import { canCreateOrEditResearch } from '@/lib/workspace/permissions';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { TasksWorkspace } from '@/components/workspace/TasksWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Research tasks · Atlas Research' };

/** Spec section 5 — Research Tasks. */
export default async function TasksPage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  let workspace;
  try {
    workspace = await getWorkspaceDetail(user.id, params.id);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) redirect('/workspace');
    throw error;
  }

  const [tasks, members] = await Promise.all([
    listResearchTasks(user.id, params.id),
    listWorkspaceMembers(user.id, params.id),
  ]);
  const serialized = tasks.map((t) => ({
    ...t,
    dueDate: t.dueDate?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            Research tasks
          </h1>
        </header>
        <WorkspaceNav workspaceId={params.id} active="tasks" />
      </div>
      <TasksWorkspace
        workspaceId={params.id}
        initialTasks={serialized}
        members={members.map((m) => ({ id: m.user.id, name: m.user.name, email: m.user.email }))}
        currentUserId={user.id}
        canCreate={canCreateOrEditResearch(workspace.myRole)}
      />
    </main>
  );
}
