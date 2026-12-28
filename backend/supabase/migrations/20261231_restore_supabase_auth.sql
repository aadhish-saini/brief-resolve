-- ============================================================================
-- BriefResolve — Restore Pure Supabase Auth Compatibility (Safe & Idempotent)
-- ============================================================================
-- Run this ONLY if you previously ran `20261227_clerk_identity.sql`,
-- `20261229_clerk_only_auth_hardening.sql`, or
-- `20261230_clerk_identity_resilience.sql` in your Supabase SQL Editor.
--
-- GUARANTEES:
--   - Does NOT delete any tables, users, profiles, projects, briefs, messages,
--     invitations, notifications, or files.
--   - Does NOT weaken or disable Row Level Security (RLS).
--   - Restores `public.briefresolve_actor_id()` to return `auth.uid()` directly
--     so every existing RLS policy & RPC works natively with Supabase Auth.
--   - Restores grants for `authenticated` on RLS-protected workspace tables.
--   - Reloads the PostgREST schema cache.

begin;

-- 1. Restore canonical actor resolution strictly to Supabase Auth (`auth.uid()`)
create or replace function public.briefresolve_actor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid();
$$;

revoke execute on function public.briefresolve_actor_id() from public;
grant execute on function public.briefresolve_actor_id() to anon, authenticated, service_role;

-- 2. Restore profile auto-creation / `supabase_user_id` compatibility safely
--    (keeps `profiles_user_id_fkey` relaxed so existing rows are never broken)
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'supabase_user_id'
  ) then
    update public.profiles as p
    set supabase_user_id = p.user_id
    where p.supabase_user_id is null
      and exists (select 1 from auth.users u where u.id = p.user_id);
  end if;
end;
$$;

-- 3. Ensure required RLS-protected table grants exist for Supabase Auth users
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.projects to authenticated;
grant select, insert, update on table public.conversations to authenticated;
grant select, insert, update on table public.messages to authenticated;
grant select, update on table public.notifications to authenticated;
grant select, insert, update, delete on table public.developer_profiles to authenticated;
grant select, insert, update, delete on table public.portfolio_projects to authenticated;
grant select on table public.project_invitations to authenticated;
grant select, insert, update on table public.saved_developers to authenticated;

-- 4. Keep `briefresolve_workflow_ready()` callable
notify pgrst, 'reload schema';
commit;
