import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getRoleHomePath, isValidRole, resolveAuthoritativeRole } from '../src/lib/supabase/roles.ts';
import { signInWithEmail, verifySignInCode, signUpWithEmail, completePasswordReset } from '../src/lib/auth/auth-service.ts';

test('role helpers resolve only Client and Developer dashboards', () => {
  assert.equal(isValidRole('client'), true);
  assert.equal(isValidRole('developer'), true);
  assert.equal(isValidRole('admin'), false);
  assert.equal(isValidRole(null), false);
  assert.equal(getRoleHomePath('client'), '/client/dashboard');
  assert.equal(getRoleHomePath('developer'), '/developer/dashboard');
});

test('workspace role defaults to unset and the saved role takes precedence', () => {
  assert.deepEqual(resolveAuthoritativeRole({}), { role: null, source: 'unset' });
  assert.deepEqual(resolveAuthoritativeRole({ profileRole: 'developer', userMetadata: { intended_role: 'client' } }),
    { role: 'developer', source: 'profile' });
});

test('password sign-in and email verification send separate requests', async (t) => {
  const requestedActions = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/auth/email');
    assert.equal(options.method, 'POST');
    const action = JSON.parse(options.body);
    requestedActions.push(action);
    return Response.json({ ok: true, redirectPath: action.action === 'login' ? '/auth/verify-email' : '/auth/select-role' });
  });
  assert.equal((await signInWithEmail('user@example.test', 'example-password')).redirectPath, '/auth/verify-email');
  assert.equal((await verifySignInCode('012345')).redirectPath, '/auth/select-role');
  assert.deepEqual(requestedActions, [
    { action: 'login', email: 'user@example.test', password: 'example-password' },
    { action: 'verify-login', code: '012345' },
  ]);
});

test('sign-up submits terms consent and recovery sends the same email as the requested code', async (t) => {
  const requestedActions = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    requestedActions.push(JSON.parse(options.body));
    return Response.json({ ok: false, error: 'Try again later.' }, { status: 429 });
  });
  const signup = await signUpWithEmail({ fullName: 'Example User', email: 'user@example.test', password: 'example-password', acceptTerms: true });
  const reset = await completePasswordReset('user@example.test', '012345', 'another-password');
  assert.equal(signup.error, 'Try again later.');
  assert.equal(reset.error, 'Try again later.');
  assert.equal(requestedActions[0].acceptTerms, true);
  assert.deepEqual(requestedActions[1], { action: 'reset', email: 'user@example.test', code: '012345', password: 'another-password' });
});
