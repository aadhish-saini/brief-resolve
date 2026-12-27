const PLACEHOLDER_TOKENS = [
  'your-project-ref',
  'your_supabase_publishable_key',
  'your-supabase-anon-key',
  'your_new_rotated_secret_key',
  'your_supabase_secret_key',
  'your-supabase-service-role-key',
];

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const lower = value.trim().toLowerCase();
  if (!lower) return true;
  return PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export interface SupabaseAdminConfig {
  url: string;
  secretKey: string;
  jwksUrl: string;
}

/**
 * Reads the public Supabase URL and Publishable Key.
 * Rejects missing values, placeholders, and accidentally pasted secret keys (`sb_secret_`).
 */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (isPlaceholder(url) || isPlaceholder(publishableKey)) {
    return null;
  }

  // Safety guard: never allow a secret key to be used as a public browser key
  if (publishableKey!.startsWith('sb_secret_')) {
    return null;
  }

  return {
    url: url!,
    publishableKey: publishableKey!,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}

/**
 * Server-only admin config. NEVER import or call from Client Components.
 */
export function getSupabaseAdminConfig(): SupabaseAdminConfig {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabaseAdminConfig() can only be called on the server.');
  }

  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  const jwksUrl = (
    process.env.SUPABASE_JWKS_URL ??
    (url ? `${url.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json` : '')
  ).trim();

  if (isPlaceholder(url)) {
    throw new Error(
      'Missing SUPABASE_URL in server environment (frontend/.env.local).'
    );
  }

  if (isPlaceholder(secretKey)) {
    throw new Error(
      'Missing or placeholder SUPABASE_SECRET_KEY in server environment. Configure a newly rotated Secret Key in frontend/.env.local.'
    );
  }

  // Safety guard: reject publishable keys pasted into the server-only secret slot
  if (secretKey!.startsWith('sb_publishable_')) {
    throw new Error(
      'SUPABASE_SECRET_KEY must be a server-only Secret Key (sb_secret_... or service_role JWT), not a publishable key.'
    );
  }

  return {
    url: url!,
    secretKey: secretKey!,
    jwksUrl,
  };
}

export function isSupabaseAdminConfigured(): boolean {
  if (typeof window !== 'undefined') return false;
  try {
    getSupabaseAdminConfig();
    return true;
  } catch {
    return false;
  }
}
