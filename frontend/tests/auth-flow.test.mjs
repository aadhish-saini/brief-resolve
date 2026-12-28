import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { getRoleHomePath, isValidRole, resolveAuthoritativeRole } from '../src/lib/supabase/roles.ts';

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

test('Supabase Auth restoration removes Clerk dependencies and wires OAuth callback and middleware', async () => {
  const [middleware, supaMiddleware, callback, authService, serverAuth, selectRole] =
    await Promise.all([
      readFile(new URL('../src/middleware.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/lib/supabase/middleware.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/auth/callback/route.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/lib/supabase/auth-service.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/lib/supabase/server-auth.ts', import.meta.url), 'utf8'),
      readFile(new URL('../src/app/auth/select-role/page.tsx', import.meta.url), 'utf8'),
    ]);

  assert.match(middleware, /updateSession/);
  assert.doesNotMatch(middleware, /clerk/i);
  assert.match(supaMiddleware, /supabase\.auth\.getUser\(\)/);
  assert.match(callback, /exchangeCodeForSession/);
  assert.match(authService, /signInWithOAuth/);
  assert.match(authService, /signInWithPassword/);
  assert.doesNotMatch(authService, /clerk/i);
  assert.match(serverAuth, /persistInitialRoleForUser/);
  assert.match(selectRole, /SelectRoleCard/);
});
