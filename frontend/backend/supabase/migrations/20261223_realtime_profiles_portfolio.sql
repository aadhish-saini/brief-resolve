-- ============================================================================
-- BriefResolve — Minimal Additive Migration: Enable Realtime for Live Sync
-- ============================================================================
-- Enables Supabase Realtime (postgres_changes) so updates made by a Developer
-- to their profile, skills, availability, or portfolio projects propagate live
-- to open Client Developer Discovery & Developer Profile views without reload.
--
-- Safe & idempotent: does NOT drop, alter, or recreate any existing tables.

do $$ begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.developer_profiles;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.portfolio_projects;
exception when duplicate_object then null; when undefined_object then null; end $$;
