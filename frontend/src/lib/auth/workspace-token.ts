export interface SafeTokenDiagnostics {
  tokenPresent: boolean;
  parseable: boolean;
  hasRoleClaim: boolean;
  roleClaimIsAuthenticated: boolean;
  roleClaimValue: string;
  isExpired: boolean;
  issuerHost: string;
  issuerHasTrailingSlash: boolean;
  hasValidSubPrefix: boolean;
}

/**
 * Extracts ONLY non-sensitive structural flags from a Clerk session JWT payload
 * for diagnostic logging. Never logs the raw JWT, signature, subject ID, or email.
 */
export function inspectClerkTokenSafely(token: string | null | undefined): SafeTokenDiagnostics {
  if (!token) {
    return {
      tokenPresent: false,
      parseable: false,
      hasRoleClaim: false,
      roleClaimIsAuthenticated: false,
      roleClaimValue: 'missing_token',
      isExpired: false,
      issuerHost: '',
      issuerHasTrailingSlash: false,
      hasValidSubPrefix: false,
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return {
      tokenPresent: true,
      parseable: false,
      hasRoleClaim: false,
      roleClaimIsAuthenticated: false,
      roleClaimValue: 'unparseable',
      isExpired: false,
      issuerHost: '',
      issuerHasTrailingSlash: false,
      hasValidSubPrefix: false,
    };
  }

  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      role?: unknown;
      exp?: unknown;
      iss?: unknown;
      sub?: unknown;
    };
    const roleStr = typeof payload.role === 'string' ? payload.role : '';
    const issStr = typeof payload.iss === 'string' ? payload.iss.trim() : '';
    let issuerHost = '';
    if (issStr) {
      try {
        const issuerUrl = new URL(issStr);
        issuerHost = issuerUrl.protocol === 'https:' ? issuerUrl.host : 'invalid_url';
      } catch {
        issuerHost = 'invalid_url';
      }
    }
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      tokenPresent: true,
      parseable: true,
      hasRoleClaim: roleStr.length > 0,
      roleClaimIsAuthenticated: roleStr === 'authenticated',
      roleClaimValue: roleStr ? (roleStr === 'authenticated' ? 'authenticated' : 'other') : 'absent',
      isExpired: typeof payload.exp === 'number' && payload.exp <= nowSec,
      issuerHost,
      issuerHasTrailingSlash: issStr.endsWith('/'),
      hasValidSubPrefix: typeof payload.sub === 'string' && /^user_[A-Za-z0-9_-]+$/.test(payload.sub),
    };
  } catch {
    return {
      tokenPresent: true,
      parseable: false,
      hasRoleClaim: false,
      roleClaimIsAuthenticated: false,
      roleClaimValue: 'invalid_json',
      isExpired: false,
      issuerHost: '',
      issuerHasTrailingSlash: false,
      hasValidSubPrefix: false,
    };
  }
}

export function getWorkspaceTokenIssue(token: SafeTokenDiagnostics) {
  if (!token.tokenPresent) return 'AUTH_TOKEN_MISSING';
  if (!token.parseable || !token.hasValidSubPrefix || !token.issuerHost || token.issuerHost === 'invalid_url') {
    return 'AUTH_JWT_REJECTED';
  }
  if (token.isExpired) return 'AUTH_TOKEN_EXPIRED';
  if (!token.roleClaimIsAuthenticated) return 'AUTH_ROLE_CLAIM_MISSING';
  return null;
}
