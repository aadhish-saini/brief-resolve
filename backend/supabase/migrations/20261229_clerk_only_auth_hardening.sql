-- ============================================================================
-- BriefResolve — Optional Post-Cutover Migration: Clerk-Only Actor Resolution
-- ============================================================================
-- Run this migration ONLY AFTER:
--   1. `20261227_clerk_identity.sql` and `20261228_brief_workflow.sql` are applied.
--   2. Clerk is configured as a Third-Party Auth provider in Supabase Dashboard.
--   3. All existing Supabase Auth users who need access have been migrated/linked
--      in `briefresolve_auth.clerk_identities`.
--
-- Effect:
--   - Restricts `public.briefresolve_actor_id()` strictly to Clerk JWT subjects
--     (`user_...`) matching an active `public.profiles` row via `clerk_identities`.
--   - Disables acceptance of legacy Supabase Auth UUID JWTs in RLS policies.
--   - Re-checks that no managed table policy or helper function still references
--     raw `auth.uid()` directly.
--
-- Safe & idempotent. Does NOT delete any users, profiles, or project data.

begin;

create or replace function public.briefresolve_actor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.jwt() ->> 'sub' ~ '^user_[A-Za-z0-9]+$' then (
      select link.profile_id
      from briefresolve_auth.clerk_identities as link
      join public.profiles as profile on profile.user_id = link.profile_id
      where link.issuer = auth.jwt() ->> 'iss'
        and link.subject = auth.jwt() ->> 'sub'
        and profile.account_status = 'active'
    )
    else null
  end;
$$;

revoke execute on function public.briefresolve_actor_id() from public;
grant execute on function public.briefresolve_actor_id() to anon, authenticated;

-- Safety sweep: ensure no policy in public/storage still calls raw auth.uid()
do $$
declare
  managed record;
  statement text;
begin
  for managed in
    select *
    from pg_policies
    where (
      schemaname = 'public'
      and tablename in (
        'profiles', 'projects', 'project_documents', 'developer_assignments',
        'conversations', 'messages', 'notifications', 'developer_profiles',
        'portfolio_projects', 'saved_developers', 'project_invitations',
        'ai_clarification_projects'
      )
      or (
        schemaname = 'storage'
        and tablename = 'objects'
        and policyname like 'briefresolve_files_%'
      )
    )
    and (qual like '%auth.uid()%' or with_check like '%auth.uid()%')
  loop
    statement := format('alter policy %I on %I.%I', managed.policyname, managed.schemaname, managed.tablename);
    if managed.qual is not null then
      statement := statement || format(' using (%s)', replace(managed.qual, 'auth.uid()', 'public.briefresolve_actor_id()'));
    end if;
    if managed.with_check is not null then
      statement := statement || format(' with check (%s)', replace(managed.with_check, 'auth.uid()', 'public.briefresolve_actor_id()'));
    end if;
    execute statement;
  end loop;
end;
$$;

notify pgrst, 'reload schema';
commit;
