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
  const configuredPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const publishableKey = isPlaceholder(configuredPub)
    ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
    : configuredPub;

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

  const serverUrl = process.env.SUPABASE_URL?.trim();
  const url = isPlaceholder(serverUrl) ? process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() : serverUrl;
  const configuredSecret = process.env.SUPABASE_SECRET_KEY?.trim();
  const secretKey = isPlaceholder(configuredSecret) ? process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() : configuredSecret;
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
      'Set SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY in the server environment.'
    );
  }

  if (!secretKey?.startsWith('sb_secret_') && !isLegacyServiceRoleKey(secretKey)) {
    throw new Error(
      'The Supabase server credential must be a Secret Key or a legacy service_role key.'
    );
  }

  return {
    url: url!,
    secretKey: secretKey!,
    jwksUrl,
  };
}

function isLegacyServiceRoleKey(value: string | undefined): boolean {
  const parts = value?.split('.') ?? [];
  if (parts.length !== 3 || parts.some(part => !part)) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'service_role';
  } catch {
    return false;
  }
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
