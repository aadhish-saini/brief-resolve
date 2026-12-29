import { NextResponse } from 'next/server';
import { briefAdmin, readStore } from '@/lib/brief-service';
import { isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import type { AiWorkflowReport } from '@/types/workspace';

export const runtime = 'nodejs';

/**
 * GET /api/developer/packets
 * Returns real, persisted Project Packets, version history, and finalized AI brief reports
 * exclusively for projects assigned to the authenticated Developer.
 */
export async function GET() {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const { data: assignedProjects, error: projErr } = await auth.supabase
    .from('projects')
    .select('id, name, description, status, client_id, created_at, updated_at')
    .eq('assigned_developer_id', auth.user.id)
    .order('updated_at', { ascending: false });

  if (projErr) {
    if (isSchemaMissingError(projErr)) {
      return NextResponse.json({ ok: true, schemaReady: false, packets: [] }, { status: 200 });
    }
    return NextResponse.json({ ok: false, error: 'Could not load assigned projects.' }, { status: 500 });
  }

  const projects = assignedProjects ?? [];
  if (projects.length === 0) {
    return NextResponse.json({ ok: true, schemaReady: true, packets: [] }, { status: 200 });
  }

  const ids = projects.map((p) => p.id);
  const clientIds = Array.from(new Set(projects.map((p) => p.client_id).filter(Boolean) as string[]));

  const db = briefAdmin();
  const [packetRows, briefRows, clientRows] = await Promise.all([
    readStore(
      db
        .from('project_packets')
        .select('id, project_id, packet_code, status, current_version, shared_with_developer, approved_at, created_at, updated_at')
        .in('project_id', ids)
    ),
    readStore(
      db
        .from('ai_clarification_projects')
        .select('project_id, title, source_request, analysis_json, report_json, rev, updated_at')
        .in('project_id', ids)
    ),
    clientIds.length
      ? readStore(db.from('profiles').select('user_id, full_name').in('user_id', clientIds))
      : Promise.resolve([]),
  ]);

  const packetIds = (packetRows || []).map((p) => p.id).filter(Boolean);
  const versionRows = packetIds.length
    ? await readStore(
        db
          .from('packet_versions')
          .select(
            'packet_id, version_number, summary_note, overview, objectives, functional_requirements, non_functional_requirements, scope, deliverables, technical_requirements, timeline, budget, assumptions, dependencies, constraints, unresolved_questions, created_by, created_at'
          )
          .in('packet_id', packetIds)
          .order('version_number', { ascending: false })
      )
    : [];

  const authorIds = Array.from(
    new Set((versionRows || []).map((v) => v.created_by).filter(Boolean) as string[])
  );
  const authorRows = authorIds.length
    ? await readStore(db.from('profiles').select('user_id, full_name').in('user_id', authorIds))
    : [];

  const clientMap = new Map((clientRows || []).map((c) => [c.user_id, c.full_name]));
  const authorMap = new Map((authorRows || []).map((a) => [a.user_id, a.full_name]));
  const packetByProject = new Map((packetRows || []).map((pk) => [pk.project_id, pk]));
  const briefByProject = new Map((briefRows || []).map((b) => [b.project_id, b]));
  const versionsByPacket = new Map<string, typeof versionRows>();
  for (const v of versionRows || []) {
    const arr = versionsByPacket.get(v.packet_id) || [];
    arr.push(v);
    versionsByPacket.set(v.packet_id, arr);
  }

  const STATUS_MAP: Record<string, string> = {
    draft: 'Draft',
    needs_clarification: 'Needs Clarification',
    pending_client_approval: 'Pending Client Approval',
    verified: 'Verified',
    shared_with_developer: 'Shared with Developer',
  };

  const packets = projects.map((proj) => {
    const pk = packetByProject.get(proj.id);
    const brief = briefByProject.get(proj.id);
    const report = (brief?.report_json as AiWorkflowReport | null) ?? null;
    const versions = pk ? versionsByPacket.get(pk.id) || [] : [];

    return {
      projectId: proj.id,
      projectName: proj.name,
      projectStatus: proj.status,
      clientName: (proj.client_id && clientMap.get(proj.client_id)) || 'Client',
      packetId: pk?.id ?? null,
      packetCode: pk?.packet_code ?? `BR-${proj.id.slice(0, 6).toUpperCase()}`,
      status: STATUS_MAP[pk?.status || 'draft'] || 'Draft',
      version: pk?.current_version ?? 1,
      sharedWithDeveloper: Boolean(pk?.shared_with_developer),
      updatedAt: pk?.updated_at || proj.updated_at,
      generatedAt: pk?.created_at || proj.created_at,
      briefRevision: brief?.rev ?? null,
      sourceRequest: brief?.source_request ?? proj.description ?? '',
      report,
      versions: versions.map((v) => ({
        version: v.version_number,
        summaryNote: v.summary_note || 'Saved version',
        author: (v.created_by && authorMap.get(v.created_by)) || 'Client',
        createdAt: v.created_at,
        overview: v.overview || '',
        objectives: v.objectives || [],
        functionalRequirements: v.functional_requirements || [],
        nonFunctionalRequirements: v.non_functional_requirements || [],
        scope: v.scope || [],
        deliverables: v.deliverables || [],
        technicalRequirements: v.technical_requirements || [],
        timeline: v.timeline || 'To be confirmed',
        budget: v.budget || '',
        assumptions: v.assumptions || [],
        dependencies: v.dependencies || [],
        constraints: v.constraints || [],
        unresolvedQuestions: v.unresolved_questions || [],
      })),
    };
  });

  return NextResponse.json(
    { ok: true, schemaReady: true, packets },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
