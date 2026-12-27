begin;

create schema if not exists briefresolve_auth;
revoke all on schema briefresolve_auth from public, anon, authenticated;

alter table public.profiles add column if not exists supabase_user_id uuid references auth.users(id) on delete cascade;
update public.profiles as profile set supabase_user_id = profile.user_id
where profile.supabase_user_id is null and exists (select 1 from auth.users where id = profile.user_id);
alter table public.profiles drop constraint if exists profiles_user_id_fkey;

create or replace function briefresolve_auth.keep_native_profile_link()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select id into new.supabase_user_id from auth.users where id = new.user_id;
  elsif new.user_id is distinct from old.user_id or new.supabase_user_id is distinct from old.supabase_user_id then
    raise exception 'Account identity cannot be changed.';
  end if;
  return new;
end;
$$;
revoke all on function briefresolve_auth.keep_native_profile_link() from public, anon, authenticated;
drop trigger if exists briefresolve_keep_native_profile_link on public.profiles;
create trigger briefresolve_keep_native_profile_link before insert or update on public.profiles
for each row execute function briefresolve_auth.keep_native_profile_link();

create table if not exists briefresolve_auth.clerk_identities (
  issuer text not null,
  subject text not null,
  profile_id uuid not null unique references public.profiles(user_id) on delete cascade,
<<<<<<< HEAD
  created_at timestamptz not null default now(),
=======
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
  primary key (issuer, subject)
);
revoke all on table briefresolve_auth.clerk_identities from public, anon, authenticated;

create or replace function public.briefresolve_actor_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select case
    when auth.jwt() ->> 'sub' ~ '^user_[A-Za-z0-9]+$' then (
      select link.profile_id from briefresolve_auth.clerk_identities as link
      join public.profiles as profile on profile.user_id = link.profile_id
      where link.issuer = auth.jwt() ->> 'iss' and link.subject = auth.jwt() ->> 'sub' and profile.account_status = 'active'
    )
    when auth.jwt() ->> 'sub' ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then auth.uid()
    else null
  end;
$$;
revoke execute on function public.briefresolve_actor_id() from public;
grant execute on function public.briefresolve_actor_id() to anon, authenticated;

create or replace function public.briefresolve_bind_clerk_profile(
  p_issuer text, p_subject text, p_role public.user_role, p_email text, p_name text, p_avatar text
)
returns table (profile_id uuid, role public.user_role, existing boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_profile_id uuid;
begin
  if p_issuer is null or p_issuer not like 'https://%' or p_subject is null or p_subject !~ '^user_[A-Za-z0-9]+$'
    or p_role is null or nullif(btrim(p_email), '') is null then
    raise sqlstate 'PT400' using message = 'Account setup information is incomplete.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_issuer || ':' || p_subject, 0));
  return query select link.profile_id, profile.role, true
  from briefresolve_auth.clerk_identities as link join public.profiles as profile on profile.user_id = link.profile_id
  where link.issuer = p_issuer and link.subject = p_subject and profile.account_status = 'active';
  if found then return; end if;

  if exists (select 1 from briefresolve_auth.clerk_identities where issuer = p_issuer and subject = p_subject) then
    raise sqlstate 'PT403' using message = 'This account is unavailable.';
  end if;
  if exists (select 1 from public.profiles as profile where lower(profile.email) = lower(btrim(p_email))) then
<<<<<<< HEAD
    raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Verify your existing account password to link it securely.';
=======
    raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Contact the team to move your existing account.';
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
  end if;

  v_profile_id := gen_random_uuid();
  insert into public.profiles (user_id, full_name, email, role, avatar_url)
  values (v_profile_id, left(coalesce(p_name, ''), 150), lower(btrim(p_email)), p_role, p_avatar);
  insert into briefresolve_auth.clerk_identities (issuer, subject, profile_id) values (p_issuer, p_subject, v_profile_id);
  return query select v_profile_id, p_role, false;
exception when unique_violation then
<<<<<<< HEAD
  raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Verify your existing account password to link it securely.';
=======
  raise sqlstate 'PT409' using message = 'This email already has a BriefResolve profile. Contact the team to move your existing account.';
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
end;
$$;
revoke all on function public.briefresolve_bind_clerk_profile(text, text, public.user_role, text, text, text) from public, anon, authenticated;
grant execute on function public.briefresolve_bind_clerk_profile(text, text, public.user_role, text, text, text) to service_role;

<<<<<<< HEAD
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
  if exists (select 1 from briefresolve_auth.clerk_identities where profile_id = v_profile.user_id) then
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

=======
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
-- Preserve the current permission predicates and change only how a verified actor is resolved.
do $$
declare
  managed record;
  statement text;
begin
  for managed in
    select oid from pg_proc where oid in (
      to_regprocedure('public.can_access_project(uuid)'),
      to_regprocedure('public.can_access_conversation(uuid)'),
      to_regprocedure('public.is_authenticated_client()'),
      to_regprocedure('public.is_project_collaborator(uuid)'),
      to_regprocedure('public.get_conversation_summaries()'),
      to_regprocedure('public.protect_message_receipt_update()')
    )
  loop
    execute replace(pg_get_functiondef(managed.oid), 'auth.uid()', 'public.briefresolve_actor_id()');
  end loop;

  for managed in select * from pg_policies where
    (schemaname = 'public' and tablename in (
      'profiles', 'projects', 'project_documents', 'developer_assignments', 'conversations', 'messages', 'notifications',
      'developer_profiles', 'portfolio_projects', 'saved_developers', 'project_invitations', 'ai_clarification_projects'
    ) or schemaname = 'storage' and tablename = 'objects' and policyname like 'briefresolve_files_%')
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

-- Check the row's owner directly so INSERT ... RETURNING can see a newly created project.
alter policy "projects_select_authorized" on public.projects using (
  client_id = (select public.briefresolve_actor_id())
  or assigned_developer_id = (select public.briefresolve_actor_id())
  or public.can_access_project(id)
);

-- Separate relationship checks from other tables' policies to avoid recursive policy expansion.
create or replace function public.briefresolve_shares_workspace(p_profile_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  with viewer as (select public.briefresolve_actor_id() as id)
  select exists (
    select 1 from public.conversations c, viewer v
    where (c.client_id = v.id and c.developer_id = p_profile_id) or (c.developer_id = v.id and c.client_id = p_profile_id)
  ) or exists (
    select 1 from public.project_invitations i, viewer v
    where (i.client_id = v.id and i.developer_id = p_profile_id) or (i.developer_id = v.id and i.client_id = p_profile_id)
  ) or exists (
    select 1 from public.projects p, viewer v
    where (p.client_id = v.id and p.assigned_developer_id = p_profile_id) or (p.assigned_developer_id = v.id and p.client_id = p_profile_id)
  );
$$;
revoke execute on function public.briefresolve_shares_workspace(uuid) from public;
grant execute on function public.briefresolve_shares_workspace(uuid) to anon, authenticated;

alter policy "profiles_select_self_or_developer" on public.profiles using (
  user_id = (select public.briefresolve_actor_id())
  or (role = 'developer' and account_status = 'active')
  or public.briefresolve_shares_workspace(user_id)
);

notify pgrst, 'reload schema';
commit;
