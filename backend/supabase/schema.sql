-- ============================================================================
-- BriefResolve — Complete Production PostgreSQL / Supabase Schema + RLS
-- ============================================================================
-- Run this migration inside the Supabase SQL Editor.
-- Idempotent where possible: preserves existing accounts and project data.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 0. Enums
-- ============================================================================
do $$ begin
  create type public.user_role as enum ('client', 'developer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum (
    'draft',
    'in_clarification',
    'pending_approval',
    'open_for_selection',
    'request_sent',
    'awaiting_response',
    'ready_for_development',
    'active',
    'in_progress',
    'under_review',
    'completed',
    'on_hold',
    'cancelled'
  );
exception when duplicate_object then null; end $$;

-- Ensure newly added enum values exist on pre-existing deployments
alter type public.project_status add value if not exists 'pending_approval';
alter type public.project_status add value if not exists 'open_for_selection';
alter type public.project_status add value if not exists 'request_sent';
alter type public.project_status add value if not exists 'awaiting_response';
alter type public.project_status add value if not exists 'active';
alter type public.project_status add value if not exists 'cancelled';

do $$ begin
  create type public.packet_status as enum (
    'draft',
    'needs_clarification',
    'pending_client_approval',
    'verified',
    'shared_with_developer'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.change_request_status as enum (
    'draft',
    'submitted',
    'under_review',
    'approved',
    'rejected',
    'completed'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.deliverable_submission_status as enum (
    'draft',
    'pending',
    'in_progress',
    'submitted'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.deliverable_review_status as enum (
    'awaiting_submission',
    'in_review',
    'approved',
    'changes_requested'
  );
exception when duplicate_object then null; end $$;

-- ============================================================================
-- 1. Profiles & Permanent Roles
-- ============================================================================
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  role public.user_role not null default 'client',
  avatar_url text,
  bio text,
  professional_title text not null default '',
  location text not null default '',
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'deleted')),
  profile_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe column additions for existing deployments
alter table public.profiles add column if not exists professional_title text not null default '';
alter table public.profiles add column if not exists location text not null default '';
alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles add column if not exists profile_completed boolean not null default false;

-- Provision new profiles with the role chosen at signup.
-- For OAuth users arriving without `intended_role`, flag `role_pending = true` so
-- `/auth/callback` or `/auth/select-role` can bind their chosen role ONCE.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_app_role text := lower(coalesce(new.raw_app_meta_data ->> 'role', ''));
  v_intended text := lower(coalesce(new.raw_user_meta_data ->> 'intended_role', ''));
  v_has_explicit_role boolean := (v_app_role in ('client', 'developer')) or (v_intended in ('client', 'developer'));
  v_role public.user_role := case
    when v_app_role in ('client', 'developer') then v_app_role::public.user_role
    when v_intended = 'developer' then 'developer'::public.user_role
    else 'client'::public.user_role
  end;
begin
  insert into public.profiles (user_id, full_name, email, role, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.email,
    v_role,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (user_id) do nothing;

  if v_has_explicit_role then
    update auth.users
    set raw_app_meta_data = (coalesce(raw_app_meta_data, '{}'::jsonb) - 'role_pending')
      || jsonb_build_object('role', v_role::text)
    where id = new.id
      and not (coalesce(raw_app_meta_data, '{}'::jsonb) ? 'role');
  else
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('role_pending', true)
    where id = new.id
      and not (coalesce(raw_app_meta_data, '{}'::jsonb) ? 'role');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Prevent users from self-escalating or switching their own role via UPDATE
create or replace function public.prevent_role_self_change()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role and current_setting('role', true) <> 'service_role' then
    raise exception 'Role changes must be performed by an administrator or service role.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_change on public.profiles;
create trigger trg_prevent_role_self_change
  before update on public.profiles
  for each row execute procedure public.prevent_role_self_change();

-- ============================================================================
-- 2. Projects (preserves shared records if one participant deletes account)
-- ============================================================================
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.profiles (user_id) on delete set null,
  assigned_developer_id uuid references public.profiles (user_id) on delete set null,
  name text not null,
  description text not null default '',
  category text not null default 'Web Application',
  status public.project_status not null default 'draft',
  progress smallint not null default 0 check (progress between 0 and 100),
  target_date date,
  budget text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects add column if not exists category text not null default 'Web Application';

-- Ensure shared projects survive account deletion (anonymized client_id = NULL)
do $$ begin
  alter table public.projects alter column client_id drop not null;
exception when others then null; end $$;

-- ============================================================================
-- 3. Developer Assignments
-- ============================================================================
create table if not exists public.developer_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  developer_id uuid references public.profiles (user_id) on delete set null,
  assigned_by uuid references public.profiles (user_id) on delete set null,
  status text not null default 'active' check (status in ('invited', 'active', 'revoked')),
  created_at timestamptz not null default now(),
  unique (project_id, developer_id)
);

-- ============================================================================
-- 4. Project Inputs
-- ============================================================================
create table if not exists public.project_inputs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  description text not null default '',
  pasted_conversation text not null default '',
  raw_requirements text not null default '',
  reference_links text[] not null default '{}',
  created_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5. Uploaded Files & Project Documents (private bucket metadata)
-- ============================================================================
create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  conversation_id uuid,
  message_id uuid,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  storage_path text not null,
  file_category text not null default 'client_file'
    check (file_category in ('client_file', 'deliverable', 'chat_attachment')),
  uploaded_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.project_documents add column if not exists file_category text not null default 'client_file';
alter table public.project_documents add column if not exists conversation_id uuid;
alter table public.project_documents add column if not exists message_id uuid;
do $$ begin
  alter table public.project_documents alter column project_id drop not null;
exception when others then null; end $$;

-- ============================================================================
-- 6. Clarification Sessions & Questions
-- ============================================================================
create table if not exists public.clarification_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clarification_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.clarification_sessions (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  category text not null check (category in ('missing', 'ambiguous', 'conflicting')),
  question text not null,
  why_needed text not null,
  source_excerpt text,
  answer text,
  status text not null default 'pending' check (status in ('pending', 'answered', 'skipped')),
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 7. Project Packets & Immutable Version History
-- ============================================================================
create table if not exists public.project_packets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  packet_code text not null unique,
  status public.packet_status not null default 'draft',
  current_version integer not null default 1,
  shared_with_developer boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.packet_versions (
  id uuid primary key default gen_random_uuid(),
  packet_id uuid not null references public.project_packets (id) on delete cascade,
  version_number integer not null,
  summary_note text not null default 'Initial draft',
  overview text not null default '',
  objectives text[] not null default '{}',
  functional_requirements text[] not null default '{}',
  non_functional_requirements text[] not null default '{}',
  scope text[] not null default '{}',
  deliverables text[] not null default '{}',
  technical_requirements text[] not null default '{}',
  timeline text not null default '',
  budget text,
  assumptions text[] not null default '{}',
  dependencies text[] not null default '{}',
  constraints text[] not null default '{}',
  unresolved_questions text[] not null default '{}',
  confirmed_items jsonb not null default '[]'::jsonb,
  inferred_items jsonb not null default '[]'::jsonb,
  unknown_items jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  unique (packet_id, version_number)
);

alter table public.packet_versions add column if not exists confirmed_items jsonb not null default '[]'::jsonb;
alter table public.packet_versions add column if not exists inferred_items jsonb not null default '[]'::jsonb;
alter table public.packet_versions add column if not exists unknown_items jsonb not null default '[]'::jsonb;

-- ============================================================================
-- 8. Conversations & Messages (deduplicated + preserves shared history)
-- ============================================================================
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  client_id uuid references public.profiles (user_id) on delete set null,
  developer_id uuid references public.profiles (user_id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations add column if not exists last_message_at timestamptz not null default now();
do $$ begin
  alter table public.conversations alter column client_id drop not null;
  alter table public.conversations alter column developer_id drop not null;
exception when others then null; end $$;

create unique index if not exists idx_unique_project_conversation
  on public.conversations (project_id, client_id, developer_id)
  where project_id is not null and client_id is not null and developer_id is not null;

create unique index if not exists idx_unique_general_conversation
  on public.conversations (client_id, developer_id)
  where project_id is null and client_id is not null and developer_id is not null;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (user_id) on delete set null,
  body text not null,
  message_type text not null default 'text' check (message_type in ('text', 'file', 'system')),
  attachment_id uuid references public.project_documents (id) on delete set null,
  attachment_name text,
  attachment_mime text,
  attachment_size bigint,
  client_msg_id text,
  sent_at timestamptz not null default now(),
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.messages add column if not exists message_type text not null default 'text';
alter table public.messages add column if not exists attachment_id uuid;
alter table public.messages add column if not exists attachment_mime text;
alter table public.messages add column if not exists attachment_size bigint;
alter table public.messages add column if not exists client_msg_id text;
alter table public.messages add column if not exists sent_at timestamptz not null default now();
alter table public.messages add column if not exists delivered_at timestamptz;

create unique index if not exists idx_messages_client_msg_id
  on public.messages (conversation_id, sender_id, client_msg_id)
  where client_msg_id is not null;

-- Prevent tampering with message content/identity and enforce monotonic recipient-only receipts
create or replace function public.protect_message_receipt_update()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) <> 'service_role' then
    if new.id is distinct from old.id
      or new.conversation_id is distinct from old.conversation_id
      or new.sender_id is distinct from old.sender_id
      or new.body is distinct from old.body
      or new.message_type is distinct from old.message_type
      or new.attachment_id is distinct from old.attachment_id
      or new.attachment_name is distinct from old.attachment_name
      or new.attachment_mime is distinct from old.attachment_mime
      or new.attachment_size is distinct from old.attachment_size
      or new.client_msg_id is distinct from old.client_msg_id
      or new.sent_at is distinct from old.sent_at
      or new.created_at is distinct from old.created_at then
      raise exception 'Only delivery and read receipt timestamps may be updated.';
    end if;

    if old.sender_id = auth.uid() then
      raise exception 'Senders cannot acknowledge delivery or read receipts for their own messages.';
    end if;

    if old.delivered_at is not null then
      new.delivered_at := old.delivered_at;
    end if;

    if old.read_at is not null then
      new.read_at := old.read_at;
    end if;

    if new.read_at is not null and new.delivered_at is null then
      new.delivered_at := new.read_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_message_receipt_update on public.messages;
create trigger trg_protect_message_receipt_update
  before update on public.messages
  for each row execute procedure public.protect_message_receipt_update();

-- Automatically update conversation timestamps on new messages
create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.conversations
  set last_message_at = new.created_at, updated_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_touch_conversation_on_message on public.messages;
create trigger trg_touch_conversation_on_message
  after insert on public.messages
  for each row execute procedure public.touch_conversation_on_message();

-- ============================================================================
-- 9. Notifications
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  notification_type text not null default 'general',
  related_project_id uuid references public.projects (id) on delete cascade,
  related_conversation_id uuid references public.conversations (id) on delete cascade,
  title text not null,
  description text not null default '',
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications add column if not exists notification_type text not null default 'general';
alter table public.notifications add column if not exists related_project_id uuid;
alter table public.notifications add column if not exists related_conversation_id uuid;

-- ============================================================================
-- 10. Project Activity Audit Trail
-- ============================================================================
create table if not exists public.project_activities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (user_id) on delete set null,
  activity_type text not null,
  description text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 11. Deliverables
-- ============================================================================
create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  developer_id uuid references public.profiles (user_id) on delete set null,
  title text not null,
  description text not null default '',
  file_id uuid references public.project_documents (id) on delete set null,
  file_name text,
  submission_status public.deliverable_submission_status not null default 'pending',
  review_status public.deliverable_review_status not null default 'awaiting_submission',
  client_feedback text,
  due_date date,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 12. Change Requests
-- ============================================================================
create table if not exists public.change_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text not null,
  related_requirement text not null default 'General Scope',
  previous_requirement text,
  new_requirement text,
  reason text not null default '',
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  status public.change_request_status not null default 'submitted',
  submitted_by uuid references public.profiles (user_id) on delete set null,
  developer_response text,
  created_packet_version integer,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.change_requests add column if not exists previous_requirement text;
alter table public.change_requests add column if not exists new_requirement text;
alter table public.change_requests add column if not exists resolved_at timestamptz;

-- ============================================================================
-- 13. Developer Marketplace Profiles, Portfolios, Saved Developers & Invites
-- ============================================================================
create table if not exists public.developer_profiles (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  headline text not null default '',
  location text not null default '',
  years_experience smallint not null default 0 check (years_experience >= 0),
  completed_projects_count integer not null default 0 check (completed_projects_count >= 0),
  availability text not null default 'Available' check (availability in ('Available', 'Busy', 'Not Available')),
  work_types text[] not null default '{}',
  pricing_models text[] not null default '{}',
  hourly_rate_min numeric(10, 2),
  hourly_rate_max numeric(10, 2),
  preferred_project_duration text,
  preferred_project_size text,
  preferred_technologies text[] not null default '{}',
  preferred_communication text,
  timezone text,
  portfolio_url text,
  github_url text,
  linkedin_url text,
  about_bio text not null default '',
  technical_skills jsonb not null default '[]'::jsonb,
  professional_skills text[] not null default '{}',
  work_history jsonb not null default '[]'::jsonb,
  education jsonb not null default '[]'::jsonb,
  certifications text[] not null default '{}',
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.developer_profiles add column if not exists education jsonb not null default '[]'::jsonb;
alter table public.developer_profiles add column if not exists certifications text[] not null default '{}';

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  developer_id uuid not null references public.profiles (user_id) on delete cascade,
  title text not null,
  category text not null default '',
  short_description text not null default '',
  overview text not null default '',
  problem_solved text not null default '',
  technical_implementation text not null default '',
  contribution text not null default '',
  technologies text[] not null default '{}',
  cover_image_url text,
  screenshots text[] not null default '{}',
  live_url text,
  github_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_developers (
  client_id uuid not null references public.profiles (user_id) on delete cascade,
  developer_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, developer_id)
);

create table if not exists public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  client_id uuid references public.profiles (user_id) on delete set null,
  developer_id uuid references public.profiles (user_id) on delete set null,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'withdrawn')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.project_invitations add column if not exists responded_at timestamptz;

-- ============================================================================
-- 14. Performance Indexes
-- ============================================================================
create index if not exists idx_profiles_role_status on public.profiles (role, account_status);
create index if not exists idx_dev_profiles_public_avail on public.developer_profiles (is_public, availability);
create index if not exists idx_projects_client on public.projects (client_id, updated_at desc);
create index if not exists idx_projects_developer on public.projects (assigned_developer_id, updated_at desc);
create index if not exists idx_invitations_dev_status on public.project_invitations (developer_id, status);
create index if not exists idx_invitations_client on public.project_invitations (client_id, created_at desc);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at asc);
create index if not exists idx_messages_conv_created_desc on public.messages (conversation_id, created_at desc, id desc);
create index if not exists idx_messages_conv_undelivered on public.messages (conversation_id, sender_id) where delivered_at is null;
create index if not exists idx_messages_conv_unread on public.messages (conversation_id, sender_id) where read_at is null;
create index if not exists idx_conversations_client_last_msg on public.conversations (client_id, last_message_at desc);
create index if not exists idx_conversations_dev_last_msg on public.conversations (developer_id, last_message_at desc);
create index if not exists idx_notifications_user_read on public.notifications (user_id, read_at, created_at desc);
create index if not exists idx_docs_project_cat on public.project_documents (project_id, file_category);
create index if not exists idx_deliverables_project on public.deliverables (project_id, created_at desc);
create index if not exists idx_change_req_project on public.change_requests (project_id, created_at desc);

-- ============================================================================
-- 15. Authorization Helper Functions
-- ============================================================================
create or replace function public.is_authenticated_client()
returns boolean
language sql
security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.role = 'client'
  );
$$;

create or replace function public.is_project_collaborator(p_project_id uuid)
returns boolean
language sql
security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.developer_assignments da
    where da.project_id = p_project_id
      and da.developer_id = auth.uid()
      and da.status = 'active'
  )
  or exists (
    select 1
    from public.project_invitations pi
    where pi.project_id = p_project_id
      and pi.developer_id = auth.uid()
      and pi.status in ('pending', 'accepted')
  );
$$;

create or replace function public.can_access_project(p_project_id uuid)
returns boolean
language sql
security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.client_id = auth.uid()
        or p.assigned_developer_id = auth.uid()
        or exists (
          select 1
          from public.developer_assignments da
          where da.project_id = p.id
            and da.developer_id = auth.uid()
            and da.status = 'active'
        )
        or exists (
          select 1
          from public.project_invitations pi
          where pi.project_id = p.id
            and pi.developer_id = auth.uid()
            and pi.status in ('pending', 'accepted')
        )
      )
  );
$$;

create or replace function public.can_access_conversation(p_conversation_id uuid)
returns boolean
language sql
security definer stable set search_path = public
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and (c.client_id = auth.uid() or c.developer_id = auth.uid())
  );
$$;

create or replace function public.get_conversation_summaries()
returns table (
  conversation_id uuid,
  last_message_id uuid,
  last_message_sender_id uuid,
  last_message_body text,
  last_message_type text,
  last_message_attachment_name text,
  last_message_created_at timestamptz,
  last_message_sent_at timestamptz,
  last_message_delivered_at timestamptz,
  last_message_read_at timestamptz,
  last_message_client_msg_id text,
  unread_count bigint,
  undelivered_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    c.id as conversation_id,
    lm.id as last_message_id,
    lm.sender_id as last_message_sender_id,
    lm.body as last_message_body,
    lm.message_type as last_message_type,
    lm.attachment_name as last_message_attachment_name,
    lm.created_at as last_message_created_at,
    lm.sent_at as last_message_sent_at,
    lm.delivered_at as last_message_delivered_at,
    lm.read_at as last_message_read_at,
    lm.client_msg_id as last_message_client_msg_id,
    coalesce(stats.unread_count, 0) as unread_count,
    coalesce(stats.undelivered_count, 0) as undelivered_count
  from public.conversations c
  left join lateral (
    select
      m.id,
      m.sender_id,
      m.body,
      m.message_type,
      m.attachment_name,
      m.created_at,
      m.sent_at,
      m.delivered_at,
      m.read_at,
      m.client_msg_id
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc, m.id desc
    limit 1
  ) lm on true
  left join lateral (
    select
      count(*) filter (where m.sender_id is distinct from auth.uid() and m.read_at is null) as unread_count,
      count(*) filter (where m.sender_id is distinct from auth.uid() and m.delivered_at is null) as undelivered_count
    from public.messages m
    where m.conversation_id = c.id
  ) stats on true
  where c.client_id = auth.uid() or c.developer_id = auth.uid()
  order by c.last_message_at desc;
$$;

grant execute on function public.get_conversation_summaries() to authenticated;

-- ============================================================================
-- 16. Row Level Security (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.developer_assignments enable row level security;
alter table public.project_inputs enable row level security;
alter table public.project_documents enable row level security;
alter table public.clarification_sessions enable row level security;
alter table public.clarification_questions enable row level security;
alter table public.project_packets enable row level security;
alter table public.packet_versions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.project_activities enable row level security;
alter table public.deliverables enable row level security;
alter table public.change_requests enable row level security;
alter table public.developer_profiles enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.saved_developers enable row level security;
alter table public.project_invitations enable row level security;

-- Drop/recreate policies idempotently
drop policy if exists "profiles_select_self_or_developer" on public.profiles;
create policy "profiles_select_self_or_developer" on public.profiles
  for select using (
    user_id = auth.uid()
    or (role = 'developer' and account_status = 'active')
    or exists (
      select 1 from public.conversations c
      where (c.client_id = auth.uid() and c.developer_id = user_id)
         or (c.developer_id = auth.uid() and c.client_id = user_id)
    )
    or exists (
      select 1 from public.project_invitations pi
      where (pi.client_id = auth.uid() and pi.developer_id = user_id)
         or (pi.developer_id = auth.uid() and pi.client_id = user_id)
    )
    or exists (
      select 1 from public.projects p
      where (p.client_id = auth.uid() and p.assigned_developer_id = user_id)
         or (p.assigned_developer_id = auth.uid() and p.client_id = user_id)
    )
  );

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "projects_select_authorized" on public.projects;
create policy "projects_select_authorized" on public.projects
  for select to authenticated
  using (
    client_id = auth.uid()
    or assigned_developer_id = auth.uid()
    or public.is_project_collaborator(id)
  );

drop policy if exists "projects_insert_client" on public.projects;
create policy "projects_insert_client" on public.projects
  for insert to authenticated
  with check (
    client_id = auth.uid()
    and public.is_authenticated_client()
  );

drop policy if exists "projects_update_client_owner" on public.projects;
create policy "projects_update_client_owner" on public.projects
  for update to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());

drop policy if exists "projects_delete_client_owner" on public.projects;
create policy "projects_delete_client_owner" on public.projects
  for delete to authenticated
  using (client_id = auth.uid());

drop policy if exists "project_inputs_access" on public.project_inputs;
create policy "project_inputs_access" on public.project_inputs
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "project_documents_access" on public.project_documents;
create policy "project_documents_access" on public.project_documents
  for all using (
    (project_id is not null and public.can_access_project(project_id))
    or (conversation_id is not null and public.can_access_conversation(conversation_id))
    or uploaded_by = auth.uid()
  )
  with check (uploaded_by = auth.uid());

drop policy if exists "clarification_sessions_access" on public.clarification_sessions;
create policy "clarification_sessions_access" on public.clarification_sessions
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "clarification_questions_access" on public.clarification_questions;
create policy "clarification_questions_access" on public.clarification_questions
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "project_packets_access" on public.project_packets;
create policy "project_packets_access" on public.project_packets
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "packet_versions_select" on public.packet_versions;
create policy "packet_versions_select" on public.packet_versions
  for select using (
    exists (
      select 1 from public.project_packets pk
      where pk.id = packet_id and public.can_access_project(pk.project_id)
    )
  );

drop policy if exists "packet_versions_insert" on public.packet_versions;
create policy "packet_versions_insert" on public.packet_versions
  for insert with check (
    exists (
      select 1 from public.project_packets pk
      where pk.id = packet_id and public.can_access_project(pk.project_id)
    )
  );

drop policy if exists "developer_assignments_select" on public.developer_assignments;
create policy "developer_assignments_select" on public.developer_assignments
  for select using (developer_id = auth.uid() or public.can_access_project(project_id));

drop policy if exists "conversations_access" on public.conversations;
drop policy if exists "conversations_select_participants" on public.conversations;
drop policy if exists "conversations_insert_authorized" on public.conversations;
drop policy if exists "conversations_update_participants" on public.conversations;

create policy "conversations_select_participants" on public.conversations
  for select using (client_id = auth.uid() or developer_id = auth.uid());

create policy "conversations_insert_authorized" on public.conversations
  for insert with check (
    (
      client_id = auth.uid()
      and exists (select 1 from public.profiles where user_id = auth.uid() and role = 'client')
    )
    or (
      developer_id = auth.uid()
      and exists (select 1 from public.profiles where user_id = auth.uid() and role = 'developer')
    )
  );

create policy "conversations_update_participants" on public.conversations
  for update using (client_id = auth.uid() or developer_id = auth.uid())
  with check (client_id = auth.uid() or developer_id = auth.uid());

drop policy if exists "messages_access" on public.messages;
create policy "messages_access" on public.messages
  for select using (public.can_access_conversation(conversation_id));

drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and public.can_access_conversation(conversation_id)
    and delivered_at is null
    and read_at is null
  );

drop policy if exists "messages_update_read" on public.messages;
create policy "messages_update_read" on public.messages
  for update using (
    public.can_access_conversation(conversation_id)
    and sender_id is distinct from auth.uid()
  )
  with check (
    public.can_access_conversation(conversation_id)
    and sender_id is distinct from auth.uid()
  );

drop policy if exists "notifications_self" on public.notifications;
create policy "notifications_self" on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists "notifications_update_self" on public.notifications;
create policy "notifications_update_self" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "project_activities_select" on public.project_activities;
create policy "project_activities_select" on public.project_activities
  for select using (public.can_access_project(project_id));

drop policy if exists "deliverables_access" on public.deliverables;
create policy "deliverables_access" on public.deliverables
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "change_requests_access" on public.change_requests;
create policy "change_requests_access" on public.change_requests
  for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists "developer_profiles_select_public" on public.developer_profiles;
create policy "developer_profiles_select_public" on public.developer_profiles
  for select using (
    user_id = auth.uid()
    or (
      is_public = true
      and exists (
        select 1 from public.profiles p
        where p.user_id = developer_profiles.user_id
          and p.role = 'developer'
          and p.account_status = 'active'
      )
    )
  );

drop policy if exists "developer_profiles_write_self" on public.developer_profiles;
create policy "developer_profiles_write_self" on public.developer_profiles
  for all using (
    user_id = auth.uid()
    and exists (select 1 from public.profiles where user_id = auth.uid() and role = 'developer')
  )
  with check (user_id = auth.uid());

drop policy if exists "portfolio_projects_select_public" on public.portfolio_projects;
create policy "portfolio_projects_select_public" on public.portfolio_projects
  for select using (
    developer_id = auth.uid()
    or exists (
      select 1 from public.developer_profiles dp
      join public.profiles p on p.user_id = dp.user_id
      where dp.user_id = portfolio_projects.developer_id
        and dp.is_public = true
        and p.role = 'developer'
        and p.account_status = 'active'
    )
  );

drop policy if exists "portfolio_projects_write_owner" on public.portfolio_projects;
create policy "portfolio_projects_write_owner" on public.portfolio_projects
  for all using (developer_id = auth.uid())
  with check (developer_id = auth.uid());

drop policy if exists "saved_developers_self" on public.saved_developers;
create policy "saved_developers_self" on public.saved_developers
  for all using (client_id = auth.uid())
  with check (client_id = auth.uid());

drop policy if exists "project_invitations_select_parties" on public.project_invitations;
create policy "project_invitations_select_parties" on public.project_invitations
  for select using (client_id = auth.uid() or developer_id = auth.uid());

drop policy if exists "project_invitations_insert_client" on public.project_invitations;
create policy "project_invitations_insert_client" on public.project_invitations
  for insert with check (
    client_id = auth.uid()
    and exists (
      select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()
    )
  );

drop policy if exists "project_invitations_update_parties" on public.project_invitations;
create policy "project_invitations_update_parties" on public.project_invitations
  for update using (client_id = auth.uid() or developer_id = auth.uid())
  with check (client_id = auth.uid() or developer_id = auth.uid());

-- ============================================================================
-- 17. Enable Supabase Realtime for Messages & Notifications
-- ============================================================================
alter table public.messages replica identity full;
alter table public.project_invitations replica identity full;
alter table public.projects replica identity full;
alter table public.notifications replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.conversations;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.project_invitations;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.projects;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ============================================================================
-- 18. Private Storage Bucket for Project Files, Deliverables & Chat Attachments
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'briefresolve-files',
  'briefresolve-files',
  false,
  20971520, -- 20 MB limit
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png',
    'image/jpeg',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
on conflict (id) do nothing;

-- Storage RLS: users may only upload/read objects linked to their authorized project or conversation
drop policy if exists "briefresolve_files_select" on storage.objects;
create policy "briefresolve_files_select" on storage.objects
  for select using (
    bucket_id = 'briefresolve-files'
    and exists (
      select 1 from public.project_documents d
      where d.storage_path = name
        and (
          d.uploaded_by = auth.uid()
          or (d.project_id is not null and public.can_access_project(d.project_id))
          or (d.conversation_id is not null and public.can_access_conversation(d.conversation_id))
        )
    )
  );

drop policy if exists "briefresolve_files_insert" on storage.objects;
create policy "briefresolve_files_insert" on storage.objects
  for insert with check (
    bucket_id = 'briefresolve-files'
    and auth.uid() is not null
  );

-- ============================================================================
-- 19. Safe Legacy Account Backfill (NEVER overwrites existing assigned roles)
-- ============================================================================
insert into public.profiles (user_id, full_name, email, role, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
  u.email,
  case
    when lower(coalesce(u.raw_app_meta_data ->> 'role', '')) = 'developer' then 'developer'::public.user_role
    when lower(coalesce(u.raw_app_meta_data ->> 'role', '')) = 'client' then 'client'::public.user_role
    when lower(coalesce(u.raw_user_meta_data ->> 'intended_role', '')) = 'developer' then 'developer'::public.user_role
    else 'client'::public.user_role
  end,
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
from auth.users u
left join public.profiles p on p.user_id = u.id
where p.user_id is null
  and (
    lower(coalesce(u.raw_app_meta_data ->> 'role', '')) in ('client', 'developer')
    or lower(coalesce(u.raw_user_meta_data ->> 'intended_role', '')) in ('client', 'developer')
  )
on conflict (user_id) do nothing;

update auth.users u
set raw_app_meta_data = (coalesce(u.raw_app_meta_data, '{}'::jsonb) - 'role_pending')
  || jsonb_build_object('role', p.role::text)
from public.profiles p
where p.user_id = u.id
  and not (coalesce(u.raw_app_meta_data, '{}'::jsonb) ? 'role');
