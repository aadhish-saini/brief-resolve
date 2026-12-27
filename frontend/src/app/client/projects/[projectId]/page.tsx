'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { mapAiApiProjectToClientProject, type AiClarifyApiProject } from '@/lib/ai-project-mapper';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { InputWorkspaceTab } from '@/components/client/workspace/InputWorkspaceTab';
import { AIClarificationTab } from '@/components/client/workspace/AIClarificationTab';
import { ProjectPacketTab } from '@/components/client/workspace/ProjectPacketTab';
import { ProjectActivityTab } from '@/components/client/workspace/ProjectActivityTab';
import { ChangeRequestsTab } from '@/components/client/workspace/ChangeRequestsTab';
import { ScopeRevisionPanel } from '@/components/client/workspace/ScopeRevisionPanel';
import { KickoffReviewPanel } from '@/components/layout/KickoffReviewPanel';

type WorkspaceTab = 'input' | 'clarification' | 'packet' | 'scope' | 'kickoff' | 'activity' | 'changes';

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'input', label: 'Input Workspace' },
  { id: 'clarification', label: 'AI Clarification' },
  { id: 'packet', label: 'Project Packet' },
  { id: 'scope', label: 'Scope Tracker' },
  { id: 'kickoff', label: 'Kickoff Review' },
  { id: 'activity', label: 'Activity' },
  { id: 'changes', label: 'Change Requests' },
];

export default function ClientProjectWorkspacePage() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { projects, user, isHydrated, addAiProject } = useClientWorkspace();

  const projectId = params.projectId;
  const tabParam = searchParams.get('tab') as WorkspaceTab | null;
  const validTabParam =
    tabParam && WORKSPACE_TABS.some((t) => t.id === tabParam) ? tabParam : null;

  const project = projects.find((p) => p.id === projectId);

  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteAttemptedId, setRemoteAttemptedId] = useState<string | null>(null);
  const [remoteError, setRemoteError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!isHydrated) return;
    if (!/^[0-9a-f-]{36}$/i.test(projectId)) {
      setRemoteAttemptedId(projectId);
      return;
    }
    let cancelled = false;
    setRemoteLoading(true);
    setRemoteError('');

    fetch(`/api/ai/clarify/${encodeURIComponent(projectId)}`, { cache: 'no-store' })
      .then(async res => {
        if (res.status === 404) return null;
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load this project.');
        return data;
      })
      .then((data) => {
        if (cancelled || !data?.ok || !data?.project) return;
        const mapped = mapAiApiProjectToClientProject(data.project as AiClarifyApiProject, {
          ownerId: data.ownerId,
          actorName: user.fullName,
          persistedTo: 'supabase',
        });
        addAiProject(mapped);
      })
      .catch(error => { if (!cancelled) setRemoteError(error.message); })
      .finally(() => {
        if (!cancelled) { setRemoteLoading(false); setRemoteAttemptedId(projectId); }
      });

    return () => {
      cancelled = true;
    };
  }, [isHydrated, projectId, user.fullName, addAiProject, refresh]);

  // Default to the right tab for the active project (clarification when AI workflow is active)
  const defaultTab: WorkspaceTab = validTabParam
    ? validTabParam
    : project?.aiWorkflow?.report
      ? 'packet'
      : project?.aiWorkflow
        ? 'clarification'
        : 'input';

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(defaultTab);

  useEffect(() => {
    if (validTabParam) {
      setActiveTab(validTabParam);
    } else if (project?.aiWorkflow?.report) {
      setActiveTab('packet');
    } else if (project?.aiWorkflow) {
      setActiveTab('clarification');
    } else {
      setActiveTab('input');
    }
  }, [projectId, validTabParam, project?.aiWorkflow?.report, Boolean(project?.aiWorkflow)]);

  function selectTab(tab: WorkspaceTab) {
    setActiveTab(tab);
    router.replace(`/client/projects/${encodeURIComponent(projectId)}?tab=${tab}`, {
      scroll: false,
    });
  }

  if (!isHydrated || (!project && (remoteLoading || remoteAttemptedId !== projectId))) {
    return (
      <div className="br-dash-panel p-12 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-6 h-6 text-[#0a73ff] animate-spin" />
        <p className="text-[14px] text-[#4b5a66]">Opening your project workspace…</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="br-dash-panel p-10 text-center">
        <h1 className="text-[20px] font-semibold text-[#171d22]">{remoteError ? 'Project unavailable' : 'Project not found'}</h1>
        <p className="mt-2 text-[14px] text-[#4b5a66]">
          {remoteError || 'This project could not be found in your workspace.'}
        </p>
        {remoteError && <button type="button" onClick={() => setRefresh(value => value + 1)} className="mt-4 block w-full font-semibold text-blue-700 underline">Retry</button>}
        <Link
          href="/client/projects"
          className="mt-5 inline-flex items-center gap-1.5 h-9 px-4 br-dash-primary-btn text-[13px] font-medium"
        >
          Back to My Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[16px] overflow-hidden">
      {/* Workspace Header & 5-Tab Navigation (pinned) */}
      <div className="shrink-0 br-dash-panel px-4 sm:px-5 pt-4 pb-0">
        <Link
          href="/client/projects"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#4b5a66] hover:text-[#171d22] mb-3 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to My Projects
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#171d22]">
                {project.name}
              </h1>
              <StatusBadge label={project.status} />
            </div>
            <p className="mt-1 text-[13.5px] text-[#4b5a66]">
              {project.category} · Developer: {project.assignedDeveloperName ?? 'Unassigned'} ·
              Packet {project.packet.packetCode} (v{project.packet.version})
            </p>
          </div>
          <span className="text-[12.5px] text-[#7b8a96]">Updated {project.lastUpdated}</span>
        </div>

        <nav
          aria-label="Project workspace tabs"
          className="flex items-center gap-1 overflow-x-auto br-dash-scroll border-t border-[#c3dceb]"
        >
          {WORKSPACE_TABS.filter(tab => tab.id !== 'scope' || project.aiWorkflow).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-4 py-3 text-[13.5px] font-medium border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'border-[#0a73ff] text-[#0a73ff]'
                    : 'border-transparent text-[#4b5a66] hover:text-[#171d22]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div
        key={`${project.id}-${activeTab}`}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden br-dash-scroll pr-1 br-dash-tab-panel"
      >
        {activeTab === 'input' && (
          <InputWorkspaceTab
            project={project}
            onGoToClarification={() => selectTab('clarification')}
            onReviseScope={() => selectTab('scope')}
          />
        )}
        {activeTab === 'clarification' && (
          <AIClarificationTab
            project={project}
            onGoToPacket={() => selectTab('packet')}
          />
        )}
        {activeTab === 'packet' && <ProjectPacketTab project={project} onClarify={() => selectTab('clarification')} />}
        {activeTab === 'scope' && project.aiWorkflow && <ScopeRevisionPanel key={project.id} projectId={project.id} onClarify={() => selectTab('clarification')}
          onUpdated={updated => addAiProject(mapAiApiProjectToClientProject(updated, {
            actorName: user.fullName, ownerId: project.aiWorkflow?.ownerId, persistedTo: 'supabase',
          }))} />}
        {activeTab === 'kickoff' && <KickoffReviewPanel key={project.id} role="client" projectId={project.id} onResolved={() => setRefresh(value => value + 1)} />}
        {activeTab === 'activity' && <ProjectActivityTab project={project} />}
        {activeTab === 'changes' && <ChangeRequestsTab project={project} />}
      </div>
    </div>
  );
}
