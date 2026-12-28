begin;

-- Existing profiles and project IDs are preserved. Provision profiles only after email verification.
drop trigger if exists on_auth_user_created on auth.users;

create unique index if not exists profiles_native_sign_in_idx
  on public.profiles (supabase_user_id) where supabase_user_id is not null;

-- Allow the privileged email-verification function to attach a native sign-in once.
-- Profile IDs and already-bound sign-ins remain immutable.
create or replace function briefresolve_auth.keep_native_profile_link()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select id into new.supabase_user_id from auth.users where id = new.user_id;
  elsif new.user_id is distinct from old.user_id then
    raise exception 'Account identity cannot be changed.';
  elsif new.supabase_user_id is distinct from old.supabase_user_id then
    if current_user in ('postgres', 'supabase_admin') and old.supabase_user_id is null and new.supabase_user_id is not null then
      if exists (select 1 from auth.users where id = new.supabase_user_id
        and email_confirmed_at is not null and lower(email) = lower(old.email)) then
        return new;
      end if;
    end if;
    raise exception 'Account identity cannot be changed.';
  end if;
  return new;
end;
$$;

create table if not exists briefresolve_auth.verified_sessions (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  verified_at timestamptz not null default now()
);

create table if not exists briefresolve_auth.email_challenges (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  code_digest text not null,
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  window_start timestamptz not null,
  sends integer not null,
  attempts integer not null default 0,
  used boolean not null default false
);

create table if not exists briefresolve_auth.cutover (
  singleton boolean primary key default true check (singleton),
  legacy_sign_in boolean not null default true
);
insert into briefresolve_auth.cutover (singleton) values (true) on conflict do nothing;

create or replace function public.briefresolve_current_session_verified()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from briefresolve_auth.verified_sessions as verified
    join auth.sessions as active on active.id = verified.session_id and active.user_id = verified.user_id
    where verified.session_id = case when auth.jwt() ->> 'session_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'session_id')::uuid end
      and verified.user_id::text = auth.jwt() ->> 'sub'
  );
$$;

create or replace function public.briefresolve_actor_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select case
    when auth.jwt() ->> 'sub' ~ '^user_[A-Za-z0-9_-]+$'
      and (select legacy_sign_in from briefresolve_auth.cutover where singleton) then (
        select profile.user_id from briefresolve_auth.clerk_identities as link
        join public.profiles as profile on profile.user_id = link.profile_id
        where rtrim(link.issuer, '/') = rtrim(coalesce(auth.jwt() ->> 'iss', ''), '/')
          and link.subject = auth.jwt() ->> 'sub' and profile.account_status = 'active'
      )
    when public.briefresolve_current_session_verified() then (
      select user_id from public.profiles
      where supabase_user_id::text = auth.jwt() ->> 'sub' and account_status = 'active'
    )
    else null
  end;
$$;

-- Also protect policies that intentionally expose shared directories to authenticated users.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'projects', 'developer_assignments', 'project_inputs', 'project_documents',
    'clarification_sessions', 'clarification_questions', 'project_packets', 'packet_versions',
    'conversations', 'messages', 'notifications', 'project_activities', 'deliverables', 'change_requests',
    'developer_profiles', 'portfolio_projects', 'saved_developers', 'project_invitations',
    'ai_clarification_projects', 'brief_api_keys', 'brief_scope_revisions', 'brief_kickoff_blockers'
  ] loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format('drop policy if exists verified_workspace_session on public.%I', table_name);
      execute format('create policy verified_workspace_session on public.%I as restrictive for all to authenticated using ((select public.briefresolve_actor_id()) is not null) with check ((select public.briefresolve_actor_id()) is not null)', table_name);
    end if;
  end loop;
end;
$$;

drop policy if exists verified_workspace_session on storage.objects;
create policy verified_workspace_session on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'briefresolve-files' or (select public.briefresolve_actor_id()) is not null)
  with check (bucket_id <> 'briefresolve-files' or (select public.briefresolve_actor_id()) is not null);

create or replace function public.briefresolve_record_verified_session(p_user uuid, p_session uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  matching_profile public.profiles;
begin
  perform pg_advisory_xact_lock(hashtextextended('briefresolve-account:' || lower(p_email), 0));
  if not exists (
    select 1 from auth.users as account join auth.sessions as active on active.user_id = account.id
    where account.id = p_user and active.id = p_session and account.email_confirmed_at is not null
      and lower(account.email) = lower(p_email)
  ) then
    raise sqlstate 'PT403' using message = 'The verified account or session is unavailable.';
  end if;

  if not exists (select 1 from public.profiles where supabase_user_id = p_user) then
    select * into matching_profile from public.profiles where lower(email) = lower(p_email);
    if found then
      if matching_profile.supabase_user_id is not null or matching_profile.account_status <> 'active'
        or (select count(*) from public.profiles where lower(email) = lower(p_email)) > 1 then
        raise sqlstate 'PT409' using message = 'Contact support to recover this workspace.';
      end if;
      update public.profiles set supabase_user_id = p_user where user_id = matching_profile.user_id;
    end if;
  elsif not exists (select 1 from public.profiles where supabase_user_id = p_user and account_status = 'active') then
    raise sqlstate 'PT403' using message = 'This workspace account is unavailable.';
  end if;

  insert into briefresolve_auth.verified_sessions (session_id, user_id) values (p_session, p_user)
  on conflict (session_id) do nothing;
end;
$$;

create or replace function public.briefresolve_issue_email_code(p_user uuid, p_session uuid, p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  request_time timestamptz := clock_timestamp();
begin
  insert into briefresolve_auth.email_challenges as challenge
    (user_id, session_id, code_digest, issued_at, expires_at, window_start, sends)
  values (p_user, p_session, p_digest, request_time, request_time + interval '10 minutes', request_time, 1)
  on conflict (user_id) do update set session_id = excluded.session_id, code_digest = excluded.code_digest,
    issued_at = excluded.issued_at, expires_at = excluded.expires_at,
    window_start = case when challenge.window_start <= excluded.issued_at - interval '1 hour'
      then excluded.issued_at else challenge.window_start end,
    sends = case when challenge.window_start <= excluded.issued_at - interval '1 hour' then 1 else challenge.sends + 1 end,
    attempts = 0, used = false
  where challenge.issued_at <= excluded.issued_at - interval '60 seconds'
    and (challenge.sends < 5 or challenge.window_start <= excluded.issued_at - interval '1 hour');
  return found;
end;
$$;

create or replace function public.briefresolve_verify_email_code(p_user uuid, p_session uuid, p_email text, p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare code_matches boolean;
begin
  update briefresolve_auth.email_challenges
  set attempts = attempts + 1, used = code_digest = p_digest
  where user_id = p_user and session_id = p_session and not used and attempts < 5 and expires_at > clock_timestamp()
  returning used into code_matches;
  if code_matches is not true then return false; end if;
  perform public.briefresolve_record_verified_session(p_user, p_session, p_email);
  return true;
end;
$$;

create or replace function public.briefresolve_assign_native_role(p_user uuid, p_session uuid, p_role public.user_role, p_name text)
returns public.user_role language plpgsql security definer set search_path = '' as $$
declare
  account_email text;
  saved_role public.user_role;
begin
  select account.email into account_email from auth.users as account
  join briefresolve_auth.verified_sessions as verified on verified.user_id = account.id
  where account.id = p_user and verified.session_id = p_session;
  if account_email is null then raise sqlstate 'PT403' using message = 'Verify your email to continue.'; end if;

  perform pg_advisory_xact_lock(hashtextextended('briefresolve-account:' || lower(account_email), 0));
  select role into saved_role from public.profiles where supabase_user_id = p_user and account_status = 'active';
  if saved_role is not null then return saved_role; end if;
  insert into public.profiles (user_id, supabase_user_id, role, email, full_name)
  values (p_user, p_user, p_role, lower(account_email), left(coalesce(p_name, ''), 150));
  return p_role;
end;
$$;

create or replace function public.briefresolve_email_auth_ready()
returns boolean language sql stable set search_path = '' as $$ select true; $$;

revoke all on function public.briefresolve_current_session_verified(), public.briefresolve_actor_id(),
  public.briefresolve_record_verified_session(uuid, uuid, text), public.briefresolve_issue_email_code(uuid, uuid, text),
  public.briefresolve_verify_email_code(uuid, uuid, text, text), public.briefresolve_assign_native_role(uuid, uuid, public.user_role, text),
  public.briefresolve_email_auth_ready() from public, anon, authenticated;
grant execute on function public.briefresolve_current_session_verified() to authenticated;
grant execute on function public.briefresolve_actor_id() to anon, authenticated, service_role;
grant execute on function public.briefresolve_record_verified_session(uuid, uuid, text),
  public.briefresolve_issue_email_code(uuid, uuid, text), public.briefresolve_verify_email_code(uuid, uuid, text, text),
  public.briefresolve_assign_native_role(uuid, uuid, public.user_role, text), public.briefresolve_email_auth_ready() to service_role;

notify pgrst, 'reload schema';

commit;
