-- ============================================================================
-- BriefResolve — Additive Migration for AI Clarification Workflow
-- ============================================================================
-- Safe & idempotent: adds optional columns for the Yes/No clarification
-- workflow & generated report without altering or dropping any existing data.
-- Run AFTER backend/supabase/schema.sql in the Supabase SQL Editor.

alter table public.clarification_sessions
  add column if not exists analysis_mode text not null default 'ai'
  check (analysis_mode in ('ai', 'standard'));

alter table public.clarification_questions
  add column if not exists yes_scope text,
  add column if not exists no_scope text,
  add column if not exists acceptance_criteria text,
  add column if not exists skill_tag text,
  add column if not exists decision_value text check (decision_value in ('yes', 'no'));

alter table public.project_packets
  add column if not exists clarification_report jsonb;

create table if not exists public.ai_clarification_projects (
  project_id uuid primary key references public.projects (id) on delete cascade,
  owner_id uuid not null references public.profiles (user_id) on delete cascade,
  title text not null,
  source_request text not null,
  analysis_mode text not null default 'ai' check (analysis_mode in ('ai', 'standard')),
  analysis_json jsonb not null default '{}'::jsonb,
  answers_json jsonb not null default '{}'::jsonb,
  report_json jsonb,
  rev integer not null default 1 check (rev > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_clarification_projects enable row level security;

drop policy if exists "ai_clarification_projects_owner" on public.ai_clarification_projects;
create policy "ai_clarification_projects_owner" on public.ai_clarification_projects
  for all
  using (owner_id = auth.uid() or public.can_access_project(project_id))
  with check (owner_id = auth.uid());
