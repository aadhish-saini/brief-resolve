import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { getRoleHomePath, isValidRole, resolveAuthoritativeRole } from '../src/lib/supabase/roles.ts';
import { getWorkspaceTokenIssue, inspectClerkTokenSafely } from '../src/lib/auth/workspace-token.ts';

test('workspace token diagnostics distinguish missing roles, expired sessions, and malformed tokens', () => {
  const claims = {
    iss: 'https://clerk.example.test',
    sub: 'user_TestAccount',
    exp: Math.floor(Date.now() / 1000) + 60,
  };
  const fixture = payload => `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.fixture`;
  const diagnose = (token) => getWorkspaceTokenIssue(inspectClerkTokenSafely(token));

  assert.equal(diagnose(null), 'AUTH_TOKEN_MISSING');
  assert.equal(diagnose('not-a-jwt'), 'AUTH_JWT_REJECTED');
  assert.equal(diagnose(fixture(claims)), 'AUTH_ROLE_CLAIM_MISSING');
  assert.equal(diagnose(fixture({ ...claims, role: 'anon' })), 'AUTH_ROLE_CLAIM_MISSING');
  assert.equal(diagnose(fixture({ ...claims, role: 'authenticated', exp: 1 })), 'AUTH_TOKEN_EXPIRED');
  assert.equal(diagnose(fixture({ ...claims, role: 'authenticated' })), null);
});

test('role helpers resolve valid Client and Developer dashboards cleanly', () => {
  assert.equal(isValidRole('client'), true);
  assert.equal(isValidRole('developer'), true);
  assert.equal(isValidRole('admin'), false);
  assert.equal(isValidRole(null), false);

  assert.equal(getRoleHomePath('client'), '/client/dashboard');
  assert.equal(getRoleHomePath('developer'), '/developer/dashboard');
});

test('resolveAuthoritativeRole treats missing profile role as unset (redirects to role selection)', () => {
  const result = resolveAuthoritativeRole({
    profileRole: null,
    appMetadata: {},
    userMetadata: {},
    profileRowFound: false,
  });
  assert.deepEqual(result, { role: null, source: 'unset' });
});

test('resolveAuthoritativeRole prefers locked DB profile role over user metadata', () => {
  const result = resolveAuthoritativeRole({
    profileRole: 'developer',
    appMetadata: {},
    userMetadata: { intended_role: 'client' },
    profileRowFound: true,
  });
  assert.deepEqual(result, { role: 'developer', source: 'profile' });
});

test('auth flow avoids silent redirect loops and guards already-signed-in Clerk calls', async () => {
  const [authService, clerkComplete, selectRole, serverAuth, authModalCtx, loginPage, registerPage] =
    await Promise.all([
      readFile(new URL('../src/lib/auth/auth-service.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/auth/clerk-complete/route.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/auth/select-role/page.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/lib/supabase/server-auth.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/components/auth/AuthModalContext.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/login/page.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/register/page.tsx', import.meta.url), 'utf8'),
    ]);

  // auth-service intercepts existing sessions and Clerk already-signed-in errors
  assert.match(authService, /isAlreadySignedInError/);
  assert.match(authService, /if \(clerk\.session && clerk\.user\)/);

  // clerk-complete uses primary DB server link RPC and checks explicit signup intent
  assert.match(clerkComplete, /resolveServerClerkLink/);
  assert.match(clerkComplete, /cookieIntent === 'signup'/);
  assert.match(clerkComplete, /status.*auth_sync/);

  // select-role stops redirect loops when status query param is set and provides sign out
  assert.match(selectRole, /isKnownStatusReason\(status\)/);
  assert.match(selectRole, /from=workspace-error/);
  assert.match(selectRole, /SignOutActionButton/);

  // server-auth passes explicit error status instead of blind redirect to /auth/select-role
  assert.match(serverAuth, /\/auth\/select-role\?status=/);
  assert.match(serverAuth, /resolveServerClerkLink/);

  // AuthModalContext avoids bounce-looping on ?from=workspace-error and redirects signed-in users
  assert.match(authModalCtx, /from.*workspace-error/);
  assert.match(authModalCtx, /hasActiveBrowserClerkSession/);

  // /login and /register redirect already-authenticated users server-side
  assert.match(loginPage, /getActiveClerkUserId/);
  assert.match(registerPage, /getActiveClerkUserId/);
});

test('SQL migration normalizes Clerk issuer trailing slashes and grants required table access', async () => {
  const sql = await readFile(
    new URL('../../backend/supabase/migrations/20261230_clerk_identity_resilience.sql', import.meta.url),
    'utf8'
  );
  assert.match(sql, /rtrim\(link\.issuer, '\/'\)/);
  assert.match(sql, /grant select on table public\.profiles to authenticated;/i);
  assert.match(sql, /grant execute on function public\.briefresolve_get_clerk_link/i);
  assert.match(sql, /notify pgrst, 'reload schema';/i);
});
