begin;

-- Securely link a verified Clerk identity to an EXISTING Supabase Auth profile
-- ONLY after the server has proved ownership of the existing Supabase Auth account
-- (e.g., via password verification matching supabase_user_id and email).
create or replace function public.briefresolve_link_clerk_to_existing_profile(
  p_issuer text,
  p_subject text,
  p_supabase_user_id uuid,
  p_email text
)
returns table (profile_id uuid, role public.user_role, linked boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_existing_link briefresolve_auth.clerk_identities;
begin
  if p_issuer is null or p_issuer not like 'https://%' or p_subject is null or p_subject !~ '^user_[A-Za-z0-9]+$'
    or p_supabase_user_id is null or nullif(btrim(p_email), '') is null then
    raise sqlstate 'PT400' using message = 'Account linking information is incomplete.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_issuer || ':' || p_subject, 0));
  perform pg_advisory_xact_lock(hashtextextended('profile-link:' || p_supabase_user_id::text, 0));

  select * into v_profile from public.profiles
  where user_id = p_supabase_user_id
    and supabase_user_id = p_supabase_user_id
    and lower(email) = lower(btrim(p_email))
  for update;

  if not found then
    raise sqlstate 'PT404' using message = 'No matching existing BriefResolve profile was found for this verified account.';
  end if;

  if v_profile.account_status <> 'active' then
    raise sqlstate 'PT403' using message = 'This account is unavailable.';
  end if;

  -- Idempotency: if already linked to this exact Clerk subject, return success
  select * into v_existing_link from briefresolve_auth.clerk_identities
  where issuer = p_issuer and subject = p_subject;
  if found then
    if v_existing_link.profile_id = v_profile.user_id then
      return query select v_profile.user_id, v_profile.role, false;
      return;
    end if;
    raise sqlstate 'PT409' using message = 'This Clerk account is already linked to a different BriefResolve profile.';
  end if;

  -- Prevent hijacking or duplicate linking of a profile already bound to another Clerk user
  if exists (select 1 from briefresolve_auth.clerk_identities as link where link.profile_id = v_profile.user_id) then
    raise sqlstate 'PT409' using message = 'This existing profile is already linked to another sign-in identity.';
  end if;

  insert into briefresolve_auth.clerk_identities (issuer, subject, profile_id)
  values (p_issuer, p_subject, v_profile.user_id);

  return query select v_profile.user_id, v_profile.role, true;
end;
$$;
revoke all on function public.briefresolve_link_clerk_to_existing_profile(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.briefresolve_link_clerk_to_existing_profile(text, text, uuid, text) to service_role;

-- Read the linked Supabase Auth user ID (if any) for safe account deletion
create or replace function public.briefresolve_get_clerk_link(
  p_issuer text,
  p_subject text
)
returns table (profile_id uuid, supabase_user_id uuid, role public.user_role, account_status text)
language sql stable security definer set search_path = ''
as $$
  select profile.user_id, profile.supabase_user_id, profile.role, profile.account_status
  from briefresolve_auth.clerk_identities as link
  join public.profiles as profile on profile.user_id = link.profile_id
  where link.issuer = p_issuer and link.subject = p_subject;
$$;
revoke all on function public.briefresolve_get_clerk_link(text, text) from public, anon, authenticated;
grant execute on function public.briefresolve_get_clerk_link(text, text) to service_role;

notify pgrst, 'reload schema';
commit;
