begin;

alter table public.ai_clarification_projects
  add column if not exists creation_key text,
  add column if not exists creation_digest text,
  add column if not exists last_operation jsonb;
create unique index if not exists ai_brief_creation_key
  on public.ai_clarification_projects (owner_id, creation_key) where creation_key is not null;
revoke insert, update, delete on public.ai_clarification_projects from public, anon, authenticated;
grant select, insert, update on public.ai_clarification_projects to service_role;

create table if not exists public.brief_api_keys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (user_id) on delete cascade,
  label text not null,
  token_hash text not null unique,
  suffix text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists brief_api_keys_owner on public.brief_api_keys (owner_id, created_at desc);

create table if not exists public.brief_scope_revisions (
  project_id uuid not null references public.projects (id) on delete cascade,
  revision integer not null,
  previous_source text not null,
  source text not null,
  diff jsonb not null,
  created_at timestamptz not null default now(),
  primary key (project_id, revision)
);

create table if not exists public.brief_kickoff_blockers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  developer_id uuid references public.profiles (user_id) on delete set null,
  request_id uuid not null,
  brief_revision integer not null,
  requirement jsonb not null,
  question text not null,
  decision text check (decision in ('yes', 'no')),
  resolution text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (project_id, developer_id, request_id)
);
create index if not exists brief_kickoff_project on public.brief_kickoff_blockers (project_id, created_at);

alter table public.brief_api_keys enable row level security;
alter table public.brief_scope_revisions enable row level security;
alter table public.brief_kickoff_blockers enable row level security;
revoke all on public.brief_api_keys, public.brief_scope_revisions, public.brief_kickoff_blockers from public, anon, authenticated;
grant select, insert, update on public.brief_api_keys, public.brief_scope_revisions, public.brief_kickoff_blockers to service_role;

create or replace function public.briefresolve_create_brief(p_actor uuid, p_key text, p_digest text, p_title text, p_source text, p_analysis jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_brief public.ai_clarification_projects;
  v_project uuid;
begin
  if not exists (select 1 from public.profiles where user_id = p_actor and role = 'client' and account_status = 'active') then
    raise sqlstate 'PT403' using message = 'Only a client can create a brief.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text || ':' || p_key, 0));
  select * into v_brief from public.ai_clarification_projects where owner_id = p_actor and creation_key = p_key;
  if found then
    if v_brief.creation_digest is distinct from p_digest then
      raise sqlstate 'PT409' using message = 'This idempotency key belongs to a different request.';
    end if;
    return jsonb_build_object('brief', to_jsonb(v_brief), 'created', false);
  end if;

  insert into public.projects (client_id, name, description, category, status, progress)
  values (p_actor, p_title, left(p_source, 300), 'Clarified Project', 'in_clarification', 15) returning id into v_project;
  insert into public.project_inputs (project_id, description, pasted_conversation, created_by)
  values (v_project, p_title, p_source, p_actor);
  insert into public.project_packets (project_id, packet_code, status)
  values (v_project, 'BR-' || upper(left(v_project::text, 13)), 'needs_clarification');
  insert into public.ai_clarification_projects (project_id, owner_id, title, source_request, analysis_mode, analysis_json, creation_key, creation_digest)
  values (v_project, p_actor, p_title, p_source, p_analysis ->> 'mode', p_analysis, p_key, p_digest) returning * into v_brief;
  insert into public.project_activities (project_id, actor_id, activity_type, description)
  values (v_project, p_actor, 'ai_clarification_started', 'Created a brief and started scope clarification.');
  return jsonb_build_object('brief', to_jsonb(v_brief), 'created', true);
end;
$$;

create or replace function public.briefresolve_publish_report(p_project uuid, p_actor uuid, p_report jsonb, p_summary text)
returns void language plpgsql set search_path = '' as $$
declare
  v_packet public.project_packets;
  v_version integer;
  v_included text[];
  v_excluded text[];
begin
  select * into v_packet from public.project_packets where project_id = p_project for update;
  if not found then return; end if;
  v_version := (select coalesce(max(version_number), v_packet.current_version) + 1 from public.packet_versions where packet_id = v_packet.id);
  v_included := array(select item ->> 'scope' from jsonb_array_elements(p_report -> 'decisions') item where item ->> 'answer' = 'yes');
  v_excluded := array(select item ->> 'scope' from jsonb_array_elements(p_report -> 'decisions') item where item ->> 'answer' = 'no');
  insert into public.packet_versions (packet_id, version_number, summary_note, overview, objectives, functional_requirements,
    scope, deliverables, technical_requirements, assumptions, confirmed_items, unknown_items, created_by)
  values (v_packet.id, v_version, p_summary, coalesce(p_report ->> 'title', ''),
    array(select item ->> 'title' from jsonb_array_elements(p_report -> 'confirmed') item),
    v_included, v_included, v_included, array(select jsonb_array_elements_text(p_report -> 'skills')),
    array(select jsonb_array_elements_text(p_report -> 'assumptions')), p_report -> 'confirmed', to_jsonb(v_excluded), p_actor);
  update public.project_packets set current_version = v_version,
    status = case when shared_with_developer then 'shared_with_developer'::public.packet_status else 'verified'::public.packet_status end,
    clarification_report = p_report, approved_by = p_actor, approved_at = now(), updated_at = now()
  where id = v_packet.id;
end;
$$;

create or replace function public.briefresolve_save_brief(p_actor uuid, p_project uuid, p_revision integer, p_digest text, p_plan jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_brief public.ai_clarification_projects;
  v_action text := p_plan ->> 'action';
  v_final jsonb := nullif(p_plan -> 'report', 'null'::jsonb);
  v_last jsonb := jsonb_build_object('revision', p_revision, 'digest', p_digest);
  v_source text;
begin
  perform 1 from public.projects where id = p_project and client_id = p_actor for update;
  if not found then raise sqlstate 'PT404' using message = 'Brief not found.'; end if;
  select * into v_brief from public.ai_clarification_projects where project_id = p_project and owner_id = p_actor for update;
  if not found then raise sqlstate 'PT404' using message = 'Brief not found.'; end if;
  if v_brief.last_operation = v_last then return to_jsonb(v_brief); end if;
  if v_brief.rev <> p_revision then raise sqlstate 'PT409' using message = 'The brief changed. Reload it and try again.'; end if;

  if v_action = 'scope' then
    v_source := p_plan ->> 'source';
    insert into public.brief_scope_revisions (project_id, revision, previous_source, source, diff)
    values (p_project, p_revision + 1, v_brief.source_request, v_source, p_plan -> 'diff');
    update public.ai_clarification_projects set source_request = v_source, analysis_json = p_plan -> 'analysis',
      analysis_mode = p_plan -> 'analysis' ->> 'mode', answers_json = p_plan -> 'answers', report_json = null,
      rev = rev + 1, last_operation = v_last, updated_at = now()
      where project_id = p_project returning * into v_brief;
    update public.project_inputs set pasted_conversation = v_source, updated_at = now()
      where id = (select id from public.project_inputs where project_id = p_project order by created_at desc limit 1);
    update public.projects set description = left(v_source, 300),
      status = case when status in ('draft', 'in_clarification', 'pending_approval', 'open_for_selection', 'ready_for_development')
        then 'in_clarification'::public.project_status else status end, updated_at = now() where id = p_project;
    insert into public.project_activities (project_id, actor_id, activity_type, description)
      values (p_project, p_actor, 'scope_revised', 'Updated the source request and reviewed affected decisions.');
    return to_jsonb(v_brief);
  end if;

  if v_action <> 'answers' or v_brief.report_json is not null then
    raise sqlstate 'PT409' using message = 'This brief is already finalized. Revise the scope to reopen it.';
  end if;
  if v_final is not null then
    v_final := jsonb_set(v_final, '{kickoffDecisions}', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'requirement', requirement, 'question', question,
        'decision', decision, 'resolution', resolution, 'resolvedAt', resolved_at) order by resolved_at)
      from public.brief_kickoff_blockers where project_id = p_project and resolved_at is not null
    ), '[]'::jsonb));
  end if;
  update public.ai_clarification_projects set answers_json = p_plan -> 'answers', report_json = v_final,
    rev = rev + 1, last_operation = v_last, updated_at = now() where project_id = p_project returning * into v_brief;
  if v_final is not null then
    perform public.briefresolve_publish_report(p_project, p_actor, v_final, 'Finalized scope and clarification decisions');
    update public.projects set progress = greatest(progress, 75),
      status = case when status in ('draft', 'in_clarification', 'pending_approval')
        then 'ready_for_development'::public.project_status else status end, updated_at = now() where id = p_project;
    insert into public.project_activities (project_id, actor_id, activity_type, description)
      values (p_project, p_actor, 'project_report_saved', 'Finalized the project brief and saved the decisions.');
  end if;
  return to_jsonb(v_brief);
end;
$$;

create or replace function public.briefresolve_flag_blocker(p_actor uuid, p_project uuid, p_revision integer,
  p_requirement integer, p_request uuid, p_question text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_brief public.ai_clarification_projects;
  v_blocker public.brief_kickoff_blockers;
  v_requirement jsonb;
begin
  perform 1 from public.projects where id = p_project and assigned_developer_id = p_actor for update;
  if not found then raise sqlstate 'PT404' using message = 'Project not found.'; end if;
  select * into v_blocker from public.brief_kickoff_blockers where project_id = p_project and developer_id = p_actor and request_id = p_request;
  if found then
    if v_blocker.question <> p_question or v_blocker.brief_revision <> p_revision or (v_blocker.requirement ->> 'index')::integer <> p_requirement then
      raise sqlstate 'PT409' using message = 'This request ID belongs to a different blocker.';
    end if;
    return to_jsonb(v_blocker);
  end if;
  select * into v_brief from public.ai_clarification_projects where project_id = p_project for update;
  if not found or v_brief.report_json is null or v_brief.rev <> p_revision then
    raise sqlstate 'PT409' using message = 'The brief is being revised. Reload the latest finalized brief.';
  end if;
  v_requirement := coalesce(v_brief.report_json -> 'reviewRequirements', v_brief.report_json -> 'confirmed') -> p_requirement;
  if p_requirement < 0 or v_requirement is null then raise sqlstate 'PT422' using message = 'Select a requirement from the brief.'; end if;
  insert into public.brief_kickoff_blockers (project_id, developer_id, request_id, brief_revision, requirement, question)
  values (p_project, p_actor, p_request, p_revision, v_requirement || jsonb_build_object('index', p_requirement), p_question) returning * into v_blocker;
  insert into public.project_activities (project_id, actor_id, activity_type, description)
    values (p_project, p_actor, 'kickoff_blocker_flagged', 'The assigned developer flagged a requirement for kickoff review.');
  return to_jsonb(v_blocker);
end;
$$;

create or replace function public.briefresolve_resolve_blocker(p_actor uuid, p_project uuid, p_blocker uuid, p_decision text, p_resolution text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_brief public.ai_clarification_projects;
  v_blocker public.brief_kickoff_blockers;
  v_report jsonb;
begin
  perform 1 from public.projects where id = p_project and client_id = p_actor for update;
  if not found then raise sqlstate 'PT404' using message = 'Project not found.'; end if;
  select * into v_brief from public.ai_clarification_projects where project_id = p_project for update;
  select * into v_blocker from public.brief_kickoff_blockers where id = p_blocker and project_id = p_project for update;
  if not found then raise sqlstate 'PT404' using message = 'Blocker not found.'; end if;
  if v_blocker.resolved_at is not null then
    if v_blocker.decision = p_decision and v_blocker.resolution = p_resolution then return to_jsonb(v_blocker); end if;
    raise sqlstate 'PT409' using message = 'This blocker has already been resolved.';
  end if;
  if v_brief.report_json is null then raise sqlstate 'PT409' using message = 'Finalize the revised brief before recording a kickoff decision.'; end if;
  update public.brief_kickoff_blockers set decision = p_decision, resolution = p_resolution, resolved_at = now()
    where id = p_blocker returning * into v_blocker;
  v_report := jsonb_set(v_brief.report_json, '{kickoffDecisions}', coalesce(v_brief.report_json -> 'kickoffDecisions', '[]'::jsonb) ||
    jsonb_build_array(jsonb_build_object('id', v_blocker.id, 'requirement', v_blocker.requirement, 'question', v_blocker.question,
      'decision', v_blocker.decision, 'resolution', v_blocker.resolution, 'resolvedAt', v_blocker.resolved_at)));
  update public.ai_clarification_projects set report_json = v_report, rev = rev + 1, updated_at = now() where project_id = p_project;
  perform public.briefresolve_publish_report(p_project, p_actor, v_report, 'Recorded a developer kickoff decision');
  insert into public.project_activities (project_id, actor_id, activity_type, description)
    values (p_project, p_actor, 'kickoff_blocker_resolved', 'The client resolved a developer blocker and saved the decision to the brief.');
  return to_jsonb(v_blocker);
end;
$$;

revoke all on function public.briefresolve_create_brief(uuid, text, text, text, text, jsonb),
  public.briefresolve_publish_report(uuid, uuid, jsonb, text), public.briefresolve_save_brief(uuid, uuid, integer, text, jsonb),
  public.briefresolve_flag_blocker(uuid, uuid, integer, integer, uuid, text),
  public.briefresolve_resolve_blocker(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.briefresolve_create_brief(uuid, text, text, text, text, jsonb),
  public.briefresolve_publish_report(uuid, uuid, jsonb, text), public.briefresolve_save_brief(uuid, uuid, integer, text, jsonb),
  public.briefresolve_flag_blocker(uuid, uuid, integer, integer, uuid, text),
  public.briefresolve_resolve_blocker(uuid, uuid, uuid, text, text) to service_role;

create or replace function public.briefresolve_invite_for_kickoff(p_actor uuid, p_project uuid, p_developer uuid, p_message text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_project public.projects;
  v_invite public.project_invitations;
begin
  select * into v_project from public.projects where id = p_project and client_id = p_actor for update;
  if not found then raise sqlstate 'PT404' using message = 'Project not found.'; end if;
  if v_project.assigned_developer_id is not null then raise sqlstate 'PT409' using message = 'This project already has an assigned developer.'; end if;
  if exists (select 1 from public.ai_clarification_projects where project_id = p_project and report_json is null) then
    raise sqlstate 'PT409' using message = 'Finalize the current brief before sending it.';
  end if;
  if not exists (select 1 from public.profiles where user_id = p_developer and role = 'developer' and account_status = 'active') then
    raise sqlstate 'PT404' using message = 'Developer is unavailable.';
  end if;
  select * into v_invite from public.project_invitations where project_id = p_project and status = 'pending' order by created_at limit 1;
  if found then
    if v_invite.developer_id = p_developer then return jsonb_build_object('invitation', to_jsonb(v_invite), 'created', false, 'name', v_project.name); end if;
    raise sqlstate 'PT409' using message = 'Another developer has a pending invitation for this project.';
  end if;
  insert into public.project_invitations (project_id, client_id, developer_id, message)
    values (p_project, p_actor, p_developer, p_message) returning * into v_invite;
  update public.projects set status = 'awaiting_response', updated_at = now() where id = p_project;
  update public.project_packets set shared_with_developer = true, status = 'shared_with_developer', updated_at = now() where project_id = p_project;
  return jsonb_build_object('invitation', to_jsonb(v_invite), 'created', true, 'name', v_project.name);
end;
$$;

create or replace function public.briefresolve_reply_to_invite(p_actor uuid, p_request uuid, p_action text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_project public.projects;
  v_invite public.project_invitations;
  v_conversation uuid;
  v_status text;
begin
  if p_action not in ('accept', 'decline', 'cancel') then raise sqlstate 'PT422' using message = 'Choose a valid invitation action.'; end if;
  select p.* into v_project from public.projects p join public.project_invitations i on i.project_id = p.id
    where i.id = p_request and ((p_action = 'cancel' and i.client_id = p_actor) or (p_action <> 'cancel' and i.developer_id = p_actor)) for update of p;
  if not found then raise sqlstate 'PT404' using message = 'Invitation not found.'; end if;
  select * into v_invite from public.project_invitations where id = p_request for update;
  v_status := case p_action when 'accept' then 'accepted' when 'decline' then 'declined' else 'cancelled' end;
  if v_invite.status = v_status then
    select id into v_conversation from public.conversations where project_id = v_project.id and client_id = v_invite.client_id and developer_id = v_invite.developer_id limit 1;
    return jsonb_build_object('invitation', to_jsonb(v_invite), 'changed', false, 'name', v_project.name, 'conversationId', v_conversation);
  end if;
  if v_invite.status <> 'pending' then raise sqlstate 'PT409' using message = 'This invitation has already been answered.'; end if;

  if p_action = 'accept' then
    if v_project.assigned_developer_id is not null and v_project.assigned_developer_id <> p_actor then
      raise sqlstate 'PT409' using message = 'Another developer is already assigned to this project.';
    end if;
    if exists (select 1 from public.ai_clarification_projects where project_id = v_project.id and report_json is null) then
      raise sqlstate 'PT409' using message = 'The client is revising the brief. Try again after it is finalized.';
    end if;
    update public.projects set assigned_developer_id = p_actor, status = 'active', updated_at = now() where id = v_project.id;
    insert into public.developer_assignments (project_id, developer_id, assigned_by, status) values (v_project.id, p_actor, v_invite.client_id, 'active')
      on conflict (project_id, developer_id) do update set status = 'active';
    if v_invite.client_id is not null then
      select id into v_conversation from public.conversations where project_id = v_project.id and client_id = v_invite.client_id and developer_id = p_actor limit 1;
      if not found then
        insert into public.conversations (project_id, client_id, developer_id) values (v_project.id, v_invite.client_id, p_actor) returning id into v_conversation;
      end if;
    end if;
  elsif v_project.assigned_developer_id is null then
    update public.projects set status = 'open_for_selection', updated_at = now() where id = v_project.id;
  end if;
  update public.project_invitations set status = v_status, responded_at = now(), updated_at = now() where id = p_request returning * into v_invite;
  return jsonb_build_object('invitation', to_jsonb(v_invite), 'changed', true, 'name', v_project.name, 'conversationId', v_conversation);
end;
$$;

revoke insert, update on public.project_invitations from public, anon, authenticated;
revoke all on function public.briefresolve_invite_for_kickoff(uuid, uuid, uuid, text),
  public.briefresolve_reply_to_invite(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.briefresolve_invite_for_kickoff(uuid, uuid, uuid, text),
  public.briefresolve_reply_to_invite(uuid, uuid, text) to service_role;

create or replace function public.briefresolve_workflow_ready()
returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke execute on function public.briefresolve_workflow_ready() from public;
grant execute on function public.briefresolve_workflow_ready() to anon, authenticated;

notify pgrst, 'reload schema';
commit;
