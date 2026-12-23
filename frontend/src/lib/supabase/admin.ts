import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminConfig, isSupabaseAdminConfigured } from './env';

export { isSupabaseAdminConfigured };

let adminClient: SupabaseClient | null = null;

/**
 * Privileged server-only Supabase admin client (bypasses RLS).
 *
 * SECURITY:
 * - Only import this inside server Route Handlers, Server Actions, or server scripts.
 * - Never import or expose in Client Components or browser bundles.
 * - Always verify the caller's authorization before executing privileged operations
 *   (e.g., authorized developer role provisioning).
 */
export function createSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Security violation: createSupabaseAdminClient() must never be executed in the browser.'
    );
  }

  if (adminClient) {
    return adminClient;
  }

  const config = getSupabaseAdminConfig();
  adminClient = createClient(config.url, config.secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminClient;
}
