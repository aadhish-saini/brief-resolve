-- ============================================================================
-- BriefResolve — Migration: Realtime Sync for Project Invitations & Projects
-- ============================================================================
-- Safe, minimal, and idempotent.
-- Enables Supabase Realtime (postgres_changes) so:
--   1. Developers immediately receive new project invitations without refreshing.
--   2. Both Client and Developer dashboards sync project status changes live
--      (e.g., awaiting_response -> active on acceptance).
--   3. Notification center updates live for both roles.
--
-- Does NOT modify tables, columns, constraints, data, or RLS policies.

alter table public.project_invitations replica identity full;
alter table public.projects replica identity full;
alter table public.notifications replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.project_invitations;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.projects;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;
