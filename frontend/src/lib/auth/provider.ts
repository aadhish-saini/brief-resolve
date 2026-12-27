export type AuthProviderKind = 'clerk' | 'supabase';

/**
 * Returns true when Clerk is configured in the environment.
 *
 * HYBRID ARCHITECTURE:
 * - Google OAuth uses Clerk ONLY (never falls back to Supabase).
 * - GitHub OAuth and email/password auth use Supabase Auth ONLY (never fall back to Clerk).
 *
 * This flag only indicates whether Clerk is available for Google sign-in — it MUST NOT
 * globally disable Supabase Auth sessions, routes, or API authorization.
 */
export function isClerkConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim());
}

/**
 * Backwards-compatible alias for `isClerkConfigured()`.
 * Prefer checking the active request's provider (`identity.provider`) when authorizing sessions.
 */
export function usesClerk(): boolean {
  return isClerkConfigured();
}
