import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { getWorkspaceDetail, WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import { listResearchProjects } from '@/lib/services/researchProjectService';
import { canManageProject } from '@/lib/workspace/permissions';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { ProjectsWorkspace } from '@/components/workspace/ProjectsWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Research projects · Atlas Research' };

/** Spec section 3 — Research Projects. */
export default async function ProjectsPage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  let workspace;
  try {
    workspace = await getWorkspaceDetail(user.id, params.id);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) redirect('/workspace');
    throw error;
  }

  const projects = await listResearchProjects(user.id, params.id);
  const serialized = projects.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            Research projects
          </h1>
        </header>
        <WorkspaceNav workspaceId={params.id} active="projects" />
      </div>
      <ProjectsWorkspace
        workspaceId={params.id}
        initialProjects={serialized}
        canCreate={canManageProject(workspace.myRole)}
      />
    </main>
  );
}
