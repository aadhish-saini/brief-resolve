export type AuthProviderKind = 'clerk';

/**
 * BriefResolve uses Clerk as the ONLY authentication and identity provider.
 * Supabase is used strictly for PostgreSQL database, RLS, Storage, and Realtime.
 *
 * Returns true when Clerk's publishable key is configured in the environment.
 */
export function isClerkConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim());
}

/**
 * Alias for `isClerkConfigured()`.
 * Kept for backwards compatibility with health checks and tests.
 */
export function usesClerk(): boolean {
  return isClerkConfigured();
}

export const CLERK_SETUP_MESSAGE =
  'Authentication via Clerk is not configured yet. Add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY to frontend/.env.local and enable Google and GitHub in your Clerk Dashboard.';
