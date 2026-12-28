-- ============================================================================
-- BriefResolve — Migration: Clerk Identity Normalization & Workspace Grants
-- ============================================================================
-- Safe, additive, and idempotent.
-- Preserves all existing profiles, roles, projects, messages, and RLS policies.
--
-- Fixes subtle failure modes after Clerk sign-in (Google & GitHub):
--   1. Normalizes trailing slashes when comparing Clerk JWT `iss` against
--      `briefresolve_auth.clerk_identities.issuer` (prevents silent NULL lookups
--      when issuer strings differ by a trailing `/`).
--   2. Relaxes Clerk subject validation safely from `^user_[A-Za-z0-9]+$` to
--      `^user_[A-Za-z0-9_-]+$`.
--   3. Ensures required table/function grants exist for `authenticated`, `anon`,
--      and `service_role` so RLS evaluates cleanly instead of throwing 42501.
--   4. Reloads the PostgREST schema cache.

begin;

create or replace function public.briefresolve_actor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.jwt() ->> 'sub' ~ '^user_[A-Za-z0-9_-]+$' then (
      select link.profile_id
      from briefresolve_auth.clerk_identities as link
      join public.profiles as profile on profile.user_id = link.profile_id
      where rtrim(link.issuer, '/') = rtrim(coalesce(auth.jwt() ->> 'iss', ''), '/')
        and link.subject = auth.jwt() ->> 'sub'
        and profile.account_status = 'active'
      limit 1
    )
    when auth.jwt() ->> 'sub' ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then auth.uid()
    else null
  end;
$$;

revoke execute on function public.briefresolve_actor_id() from public;
grant execute on function public.briefresolve_actor_id() to anon, authenticated, service_role;

create or replace function public.briefresolve_bind_clerk_profile(
  p_issuer text,
  p_subject text,
  p_role public.user_role,
  p_email text,
  p_name text,
  p_avatar text
)
returns table (profile_id uuid, role public.user_role, existing boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_issuer text := rtrim(btrim(coalesce(p_issuer, '')), '/');
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_profile_id uuid;
begin
  if v_issuer not like 'https://%'
    or p_subject is null
    or p_subject !~ '^user_[A-Za-z0-9_-]+$'
    or p_role is null
    or v_email = '' then
    raise sqlstate 'PT400' using message = 'Account setup information is incomplete.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_issuer || ':' || p_subject, 0));

  return query
  select link.profile_id, profile.role, true
  from briefresolve_auth.clerk_identities as link
  join public.profiles as profile on profile.user_id = link.profile_id
  where rtrim(link.issuer, '/') = v_issuer
    and link.subject = p_subject
    and profile.account_status = 'active'
  limit 1;
  if found then
    return;
  end if;

  if exists (
    select 1 from briefresolve_auth.clerk_identities as link
    where rtrim(link.issuer, '/') = v_issuer and link.subject = p_subject
  ) then
    raise sqlstate 'PT403' using message = 'This account is unavailable.';
  end if;

  if exists (
    select 1 from public.profiles as profile
    where lower(profile.email) = v_email
  ) then
    raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Verify your existing account password to link it securely.';
  end if;

  v_profile_id := gen_random_uuid();
  insert into public.profiles (user_id, full_name, email, role, avatar_url)
  values (v_profile_id, left(coalesce(p_name, ''), 150), v_email, p_role, p_avatar);

  insert into briefresolve_auth.clerk_identities (issuer, subject, profile_id)
  values (v_issuer, p_subject, v_profile_id);

  return query select v_profile_id, p_role, false;
exception when unique_violation then
  raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Verify your existing account password to link it securely.';
end;
$$;

revoke all on function public.briefresolve_bind_clerk_profile(text, text, public.user_role, text, text, text) from public, anon, authenticated;
grant execute on function public.briefresolve_bind_clerk_profile(text, text, public.user_role, text, text, text) to service_role;

create or replace function public.briefresolve_link_clerk_to_existing_profile(
  p_issuer text,
  p_subject text,
  p_supabase_user_id uuid,
  p_email text
)
returns table (profile_id uuid, role public.user_role, linked boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_issuer text := rtrim(btrim(coalesce(p_issuer, '')), '/');
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_profile public.profiles;
  v_existing_link briefresolve_auth.clerk_identities;
begin
  if v_issuer not like 'https://%'
    or p_subject is null
    or p_subject !~ '^user_[A-Za-z0-9_-]+$'
    or p_supabase_user_id is null
    or v_email = '' then
    raise sqlstate 'PT400' using message = 'Account linking information is incomplete.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_issuer || ':' || p_subject, 0));
  perform pg_advisory_xact_lock(hashtextextended('profile-link:' || p_supabase_user_id::text, 0));

  select * into v_profile from public.profiles
  where user_id = p_supabase_user_id
    and supabase_user_id = p_supabase_user_id
    and lower(email) = v_email
  for update;

  if not found then
    raise sqlstate 'PT404' using message = 'No matching existing BriefResolve profile was found for this verified account.';
  end if;

  if v_profile.account_status <> 'active' then
    raise sqlstate 'PT403' using message = 'This account is unavailable.';
  end if;

  select * into v_existing_link from briefresolve_auth.clerk_identities as link
  where rtrim(link.issuer, '/') = v_issuer and link.subject = p_subject
  limit 1;
  if found then
    if v_existing_link.profile_id = v_profile.user_id then
      return query select v_profile.user_id, v_profile.role, false;
      return;
    end if;
    raise sqlstate 'PT409' using message = 'This Clerk account is already linked to a different BriefResolve profile.';
  end if;

  if exists (
    select 1 from briefresolve_auth.clerk_identities as link
    where link.profile_id = v_profile.user_id
  ) then
    raise sqlstate 'PT409' using message = 'This existing profile is already linked to another sign-in identity.';
  end if;

  insert into briefresolve_auth.clerk_identities (issuer, subject, profile_id)
  values (v_issuer, p_subject, v_profile.user_id);

  return query select v_profile.user_id, v_profile.role, true;
end;
$$;

revoke all on function public.briefresolve_link_clerk_to_existing_profile(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.briefresolve_link_clerk_to_existing_profile(text, text, uuid, text) to service_role;

create or replace function public.briefresolve_get_clerk_link(
  p_issuer text,
  p_subject text
)
returns table (profile_id uuid, supabase_user_id uuid, role public.user_role, account_status text)
language sql
stable
security definer
set search_path = ''
as $$
  select profile.user_id, profile.supabase_user_id, profile.role, profile.account_status
  from briefresolve_auth.clerk_identities as link
  join public.profiles as profile on profile.user_id = link.profile_id
  where rtrim(link.issuer, '/') = rtrim(btrim(coalesce(p_issuer, '')), '/')
    and link.subject = p_subject
  limit 1;
$$;

revoke all on function public.briefresolve_get_clerk_link(text, text) from public, anon, authenticated;
grant execute on function public.briefresolve_get_clerk_link(text, text) to service_role;

-- Ensure RLS-protected table grants exist so authenticated Clerk JWTs evaluate policies
-- instead of failing with 42501 permission denied.
grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table public.projects to authenticated;
grant select, insert, update on table public.conversations to authenticated;
grant select, insert, update on table public.messages to authenticated;
grant select, update on table public.notifications to authenticated;
grant select, insert, update, delete on table public.developer_profiles to authenticated;
grant select, insert, update, delete on table public.portfolio_projects to authenticated;
grant select on table public.project_invitations to authenticated;

-- Normalize any existing stored issuer values (idempotent; skips rows that would collide)
update briefresolve_auth.clerk_identities as link
set issuer = rtrim(btrim(link.issuer), '/')
where link.issuer <> rtrim(btrim(link.issuer), '/')
  and not exists (
    select 1 from briefresolve_auth.clerk_identities as other
    where other.issuer = rtrim(btrim(link.issuer), '/')
      and other.subject = link.subject
  );

notify pgrst, 'reload schema';
commit;

-- Optional diagnostic query (run separately in Supabase SQL Editor if verifying links):
-- select link.issuer, link.subject, p.user_id, p.email, p.role, p.account_status
-- from briefresolve_auth.clerk_identities link
-- join public.profiles p on p.user_id = link.profile_id
-- order by link.created_at desc
-- limit 25;
