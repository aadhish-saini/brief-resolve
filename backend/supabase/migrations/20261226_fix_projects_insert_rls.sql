-- ============================================================================
-- BriefResolve — Migration: Fix `projects` INSERT / RETURNING RLS Policy
-- ============================================================================
-- Safe, minimal, and idempotent.
-- Does NOT disable RLS, alter column types, remove constraints, or drop data.
-- Run this in the Supabase SQL Editor (do NOT rerun full schema.sql).
--
-- Root causes addressed:
--   1. `projects_select_authorized` previously called `can_access_project(id)`,
--      which executes `SELECT 1 FROM public.projects` inside a SECURITY DEFINER
--      function. On `INSERT ... RETURNING` (used by `.insert(...).select()`),
--      PostgreSQL evaluates the SELECT policy before the new row is visible to
--      a self-referencing subquery, rejecting valid inserts with error 42501:
--      "new row violates row-level security policy for table projects".
--   2. Accounts created before `on_auth_user_created` existed (or OAuth users
--      whose initial role fell back to metadata) can pass API role checks yet
--      lack a row in `public.profiles`, causing `projects_insert_client`'s
--      `EXISTS (SELECT 1 FROM public.profiles ...)` check to evaluate FALSE.

-- 1. Safely ensure every existing auth user with a known role has a profile row
--    (NEVER overwrites existing profile rows or locked roles).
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

-- 2. Helper: check whether the authenticated user has role = 'client'
--    (SECURITY DEFINER avoids any cross-policy visibility surprises on profiles).
create or replace function public.is_authenticated_client()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.role = 'client'
  );
$$;

-- 3. Helper: check collaborator membership WITHOUT self-querying public.projects.
create or replace function public.is_project_collaborator(p_project_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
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

-- 4. Keep RLS enabled on public.projects (never disable RLS).
alter table public.projects enable row level security;

-- 5. Fix SELECT policy to check direct ownership columns on the row itself first,
--    avoiding self-query visibility issues during `INSERT ... RETURNING`.
--    Preserves identical access rules for clients, assigned developers, and invited collaborators.
drop policy if exists "projects_select_authorized" on public.projects;
create policy "projects_select_authorized" on public.projects
  for select to authenticated
  using (
    client_id = auth.uid()
    or assigned_developer_id = auth.uid()
    or public.is_project_collaborator(id)
  );

-- 6. Tighten INSERT policy: only authenticated clients may insert projects for themselves.
drop policy if exists "projects_insert_client" on public.projects;
create policy "projects_insert_client" on public.projects
  for insert to authenticated
  with check (
    client_id = auth.uid()
    and public.is_authenticated_client()
  );

-- 7. Preserve existing UPDATE and DELETE policies unchanged.
drop policy if exists "projects_update_client_owner" on public.projects;
create policy "projects_update_client_owner" on public.projects
  for update to authenticated
  using (client_id = auth.uid())
  with check (client_id = auth.uid());

drop policy if exists "projects_delete_client_owner" on public.projects;
create policy "projects_delete_client_owner" on public.projects
  for delete to authenticated
  using (client_id = auth.uid());

-- Optional diagnostic query (run separately in Supabase SQL Editor if an account still fails):
-- select u.id, u.email, u.raw_app_meta_data ->> 'role' as jwt_role,
--        u.raw_user_meta_data ->> 'intended_role' as intended_role,
--        p.role as profile_role
-- from auth.users u
-- left join public.profiles p on p.user_id = u.id
-- order by u.created_at desc
-- limit 20;
