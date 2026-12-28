import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { getWorkspaceDetail } from '@/lib/services/workspaceService';
import { getWorkspaceDashboard } from '@/lib/services/workspaceDashboardService';
import { WorkspaceNotFoundError } from '@/lib/services/workspaceService';
import { WorkspaceNav } from '@/components/workspace/WorkspaceNav';
import { WorkspaceDashboard } from '@/components/workspace/WorkspaceDashboard';

export const dynamic = 'force-dynamic';

interface WorkspacePageProps {
  params: { id: string };
}

export async function generateMetadata({ params: _params }: WorkspacePageProps): Promise<Metadata> {
  return { title: 'Research workspace · Atlas Research' };
}

/** Spec section 14 — the workspace dashboard, the default landing page for
 * a single workspace. */
export default async function WorkspaceDashboardPage({ params }: WorkspacePageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  let workspace;
  try {
    workspace = await getWorkspaceDetail(user.id, params.id);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) redirect('/workspace');
    throw error;
  }

  const dashboard = await getWorkspaceDashboard(user.id, params.id);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="page-band -mt-12 mb-8 pt-9">
        <header>
          <h1 className="text-ink text-balance font-serif text-3xl font-semibold sm:text-4xl">
            {workspace.name}
          </h1>
          <p className="text-ink/60 mt-1 text-sm">Your role: {workspace.myRole}</p>
        </header>
        <WorkspaceNav workspaceId={params.id} active="dashboard" />
      </div>
      <WorkspaceDashboard workspaceId={params.id} initialDashboard={dashboard} />
    </main>
  );
}
