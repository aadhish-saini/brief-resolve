import { getBrowserClerk } from '@/lib/auth/browser';
import { CLERK_SETUP_MESSAGE, isClerkConfigured } from '@/lib/auth/provider';
import { formatRoleLabel, type UserRole } from '@/lib/supabase/roles';

export type OAuthProvider = 'google' | 'github';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  requiresEmailVerification?: boolean;
  requiresResetCode?: boolean;
  requiresAccountLink?: boolean;
  redirectPath?: string;
  role?: UserRole;
}

function extractClerkError(err: unknown, fallback: string): string {
  const clerkErr = err as { errors?: Array<{ longMessage?: string; message?: string }> };
  return (
    clerkErr?.errors?.[0]?.longMessage ||
    clerkErr?.errors?.[0]?.message ||
    (err instanceof Error ? err.message : fallback)
  );
}

function isAlreadySignedInError(err: unknown): boolean {
  const clerkErr = err as { errors?: Array<{ code?: string; longMessage?: string; message?: string }> };
  const first = clerkErr?.errors?.[0];
  const code = (first?.code ?? '').toLowerCase();
  if (code === 'session_exists' || code === 'identifier_already_signed_in') {
    return true;
  }
  const msg = `${first?.longMessage ?? ''} ${first?.message ?? ''} ${err instanceof Error ? err.message : ''}`;
  return /already signed in/i.test(msg);
}

async function saveOAuthIntent(role: UserRole | undefined, intent: 'login' | 'signup') {
  if (!role) return;
  await fetch('/api/auth/oauth-intent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, intent }),
  }).catch(() => {
    // Non-fatal fallback; callback routes missing cookies to /auth/select-role
  });
}

export async function resolveSessionRedirectPath(): Promise<{
  ok: boolean;
  role?: UserRole;
  redirectPath?: string;
  error?: string;
}> {
  const res = await fetch('/api/auth/session', { cache: 'no-store' });
  const payload = (await res.json().catch(() => ({}))) as {
    authenticated?: boolean;
    role?: UserRole | null;
    redirectPath?: string | null;
    error?: string;
  };
  if (!res.ok) {
<<<<<<< HEAD
    if (payload.authenticated) return { ok: true, redirectPath: '/auth/select-role' };
=======
    if (payload.authenticated) {
      return { ok: true, redirectPath: payload.redirectPath || '/auth/select-role?status=connection' };
    }
>>>>>>> c7c50de (Clerk auth role select fix)
    return { ok: false, error: payload.error || 'Could not verify your workspace account.' };
  }
  if (!payload.authenticated) {
    return { ok: false, error: 'Your sign-in session could not be verified. Please sign in again.' };
  }
<<<<<<< HEAD
  if (payload.role && payload.redirectPath) {
    return { ok: true, role: payload.role, redirectPath: payload.redirectPath };
=======
  if (payload.redirectPath) {
    return { ok: true, role: payload.role ?? undefined, redirectPath: payload.redirectPath };
>>>>>>> c7c50de (Clerk auth role select fix)
  }
  return { ok: true, redirectPath: '/auth/select-role' };
}

async function assignRoleAfterClerkSignUp(role: UserRole): Promise<AuthActionResult> {
  const res = await fetch('/api/auth/assign-role', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    role?: UserRole;
    redirectPath?: string;
    requiresAccountLink?: boolean;
    error?: string;
  };

  if (payload.requiresAccountLink) {
    return {
      ok: true,
      requiresAccountLink: true,
      redirectPath: `/auth/select-role?role=${encodeURIComponent(role)}&link=required`,
    };
  }

  if (!res.ok || !payload.ok || !payload.redirectPath) {
    return {
      ok: true,
      redirectPath: `/auth/select-role?role=${encodeURIComponent(role)}`,
    };
  }

  return {
    ok: true,
    role: payload.role ?? role,
    redirectPath: payload.redirectPath,
  };
}

/**
 * Initiates Google or GitHub OAuth STRICTLY through Clerk.
 * Supabase Auth is never used for OAuth.
 */
export async function signInWithOAuthProvider(
  provider: OAuthProvider,
  options?: {
    nextPath?: string;
    role?: UserRole;
    intent?: 'login' | 'signup';
  }
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  const label = provider === 'google' ? 'Google' : 'GitHub';
  const strategy = provider === 'google' ? 'oauth_google' : 'oauth_github';

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    // If the user is already authenticated in Clerk, never trigger OAuth again
    // (which causes Clerk to throw "You are already signed in.").
    if (clerk.session && clerk.user) {
      return await resolveSessionRedirectPath();
    }

    // Persist the chosen role & intent in short-lived HttpOnly cookies BEFORE redirecting
    await saveOAuthIntent(options?.role, options?.intent ?? 'login');

    const callbackUrl = `${window.location.origin}/auth/clerk-callback`;
    const completeUrl = `${window.location.origin}/auth/clerk-complete`;

    if (options?.intent === 'signup') {
      await clerk.client.signUp.authenticateWithRedirect({
        strategy,
        redirectUrl: callbackUrl,
        redirectUrlComplete: completeUrl,
      });
    } else {
      await clerk.client.signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: callbackUrl,
        redirectUrlComplete: completeUrl,
      });
    }

    return { ok: true };
  } catch (err) {
    if (isAlreadySignedInError(err)) {
      return await resolveSessionRedirectPath();
    }
    return {
      ok: false,
      error: extractClerkError(err, `Unable to start ${label} sign-in via Clerk.`),
    };
  }
}

export async function signInWithGoogleViaClerk(options?: {
  role?: UserRole;
  intent?: 'login' | 'signup';
}): Promise<AuthActionResult> {
  return signInWithOAuthProvider('google', options);
}

/**
 * Email & password sign-in strictly via Clerk.
 */
export async function signInWithEmail(
  email: string,
  password: string,
  _selectedRole?: UserRole,
  _captchaToken?: string
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    if (clerk.session && clerk.user) {
      return await resolveSessionRedirectPath();
    }

    const attempt = await clerk.client.signIn.create({
      identifier: email.trim(),
      password,
    });

    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
      return await resolveSessionRedirectPath();
    }

    if (attempt.status === 'needs_second_factor' || attempt.status === 'needs_client_trust') {
      return { ok: true, redirectPath: '/login?verify=required' };
    }

    if (attempt.status === 'needs_new_password') {
      return {
        ok: false,
        error: 'Please reset your password using "Forgot password?" before signing in.',
      };
    }

    return {
      ok: false,
      error: 'Additional verification is required to finish signing in. Please try again.',
    };
  } catch (err) {
    if (isAlreadySignedInError(err)) {
      return await resolveSessionRedirectPath();
    }
    return {
      ok: false,
      error: extractClerkError(err, 'Unable to sign in right now. Check your email and password.'),
    };
  }
}

/**
 * Email & password registration strictly via Clerk.
 * When email verification is enabled in Clerk, sends a 6-digit verification code
 * and returns `requiresEmailVerification: true`.
 */
export async function signUpWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  captchaToken?: string;
}): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    if (clerk.session && clerk.user) {
      return await resolveSessionRedirectPath();
    }

    await saveOAuthIntent(params.role, 'signup');

    const parts = params.fullName.trim().split(/\s+/).filter(Boolean);
    const firstName = parts[0] ?? '';
    const lastName = parts.slice(1).join(' ');

    const attempt = await clerk.client.signUp.create({
      emailAddress: params.email.trim(),
      password: params.password,
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
    });

    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
      return await assignRoleAfterClerkSignUp(params.role);
    }

    if (
      attempt.status === 'missing_requirements' &&
      attempt.unverifiedFields?.includes('email_address')
    ) {
      await attempt.prepareEmailAddressVerification({ strategy: 'email_code' });
      return {
        ok: true,
        requiresEmailVerification: true,
        role: params.role,
        message: `Account created as ${formatRoleLabel(
          params.role
        )}. Enter the 6-digit verification code sent to ${params.email.trim()}.`,
      };
    }

    return {
      ok: false,
      error: 'Additional account setup steps are required in Clerk Dashboard settings.',
    };
  } catch (err) {
    if (isAlreadySignedInError(err)) {
      return await resolveSessionRedirectPath();
    }
    return {
      ok: false,
      error: extractClerkError(err, 'Unable to create your account right now.'),
    };
  }
}

/**
 * Verifies the 6-digit email code sent during Clerk sign-up, activates the session,
 * and binds the user's selected role server-side.
 */
export async function verifySignUpEmailCode(
  code: string,
  role: UserRole
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    const attempt = await clerk.client.signUp.attemptEmailAddressVerification({
      code: code.trim(),
    });

    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
      return await assignRoleAfterClerkSignUp(role);
    }

    return {
      ok: false,
      error: 'Could not verify that code. Check the 6-digit code and try again.',
    };
  } catch (err) {
    if (isAlreadySignedInError(err)) {
      return await resolveSessionRedirectPath();
    }
    return {
      ok: false,
      error: extractClerkError(err, 'Invalid or expired verification code.'),
    };
  }
}

/**
 * Starts Clerk's email-code password reset flow.
 */
export async function requestPasswordReset(
  email: string,
  _captchaToken?: string
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    await clerk.client.signIn.create({
      strategy: 'reset_password_email_code',
      identifier: email.trim(),
    });

    return {
      ok: true,
      requiresResetCode: true,
      message: 'We sent a 6-digit password reset code to your email address.',
    };
  } catch (err) {
    return {
      ok: false,
      error: extractClerkError(err, 'Unable to send password reset code.'),
    };
  }
}

/**
 * Completes Clerk's email-code password reset flow and signs the user in.
 */
export async function completePasswordReset(
  code: string,
  newPassword: string
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.client) {
      return {
        ok: false,
        error: 'Clerk is still loading or unavailable. Please refresh and try again.',
      };
    }

    const attempt = await clerk.client.signIn.attemptFirstFactor({
      strategy: 'reset_password_email_code',
      code: code.trim(),
      password: newPassword,
    });

    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
      const resolved = await resolveSessionRedirectPath();
      return {
        ok: true,
        message: 'Your password has been reset. Redirecting to your workspace...',
        redirectPath: resolved.redirectPath ?? '/auth/select-role',
        role: resolved.role,
      };
    }

    if (attempt.status === 'needs_second_factor') {
      return {
        ok: false,
        error: 'Password reset succeeded, but second-factor verification is required to sign in.',
      };
    }

    return {
      ok: false,
      error: 'Could not complete password reset. Check the code and try again.',
    };
  } catch (err) {
    return {
      ok: false,
      error: extractClerkError(err, 'Invalid reset code or weak password.'),
    };
  }
}

/**
 * Changes the password for a currently signed-in Clerk user.
 */
export async function changePasswordWithReauth(
  currentPassword: string,
  newPassword: string
): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: false, error: CLERK_SETUP_MESSAGE };
  }

  if (!currentPassword) {
    return { ok: false, error: 'Please enter your current password.' };
  }

  try {
    const clerk = await getBrowserClerk();
    if (!clerk?.user) {
      return {
        ok: false,
        error: 'Please sign in again before changing your password.',
      };
    }

    await clerk.user.updatePassword({
      currentPassword,
      newPassword,
      signOutOfOtherSessions: true,
    });

    return {
      ok: true,
      message: 'Your password has been changed successfully.',
    };
  } catch (err) {
    return {
      ok: false,
      error: extractClerkError(
        err,
        'Unable to change your password. If you use Google or GitHub sign-in, manage your account on /account.'
      ),
    };
  }
}

/**
 * Signs out the active Clerk session cleanly.
 */
export async function signOutUser(): Promise<AuthActionResult> {
  if (!isClerkConfigured()) {
    return { ok: true };
  }

  try {
    const clerk = await getBrowserClerk();
    if (clerk?.session) {
      await clerk.signOut({ redirectUrl: '/' });
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: extractClerkError(err, 'Unable to sign out right now. Please try again.'),
    };
  }
}
