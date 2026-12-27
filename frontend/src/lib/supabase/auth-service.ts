import { createSupabaseBrowserClient, isSupabaseConfigured } from './client';
import { getBrowserClerk } from '@/lib/auth/browser';
import { usesClerk } from '@/lib/auth/provider';
import {
  formatRoleLabel,
  getRoleHomePath,
  resolveAuthoritativeRole,
  type UserRole,
} from './roles';

export type OAuthProvider = 'google' | 'github';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  requiresEmailVerification?: boolean;
  redirectPath?: string;
  role?: UserRole;
}

const NOT_CONFIGURED_MESSAGE =
  'Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local and enable Google/GitHub providers in your Supabase Dashboard.';

export async function signInWithOAuthProvider(
  provider: OAuthProvider,
  options?: {
    nextPath?: string;
    role?: UserRole;
    intent?: 'login' | 'signup';
  }
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  try {
    // Persist the chosen role & intent in short-lived HttpOnly cookies BEFORE leaving
    // for Google/GitHub so Supabase stripping query params cannot drop the role.
    if (options?.role) {
      await fetch('/api/auth/oauth-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: options.role,
          intent: options.intent ?? 'login',
        }),
      }).catch(() => {
        // Non-fatal fallback; callback handles missing cookies via /auth/select-role
      });
    }

    const supabase = createSupabaseBrowserClient();
    const redirectTo =
      options?.nextPath === '/reset-password'
        ? `${window.location.origin}/auth/callback?next=/reset-password`
        : `${window.location.origin}/auth/callback`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        queryParams:
          provider === 'google'
            ? { access_type: 'offline', prompt: 'select_account' }
            : undefined,
      },
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to start OAuth sign-in.',
    };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  _selectedRole?: UserRole,
  captchaToken?: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (!data.user) {
      return { ok: false, error: 'Unable to verify your authenticated account.' };
    }

    // Retrieve the authoritative saved role from backend (the login selector NEVER overrides it)
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', data.user.id)
      .maybeSingle();

    const { role: registeredRole } = resolveAuthoritativeRole({
      profileRole: profile?.role,
      appMetadata: (data.user.app_metadata ?? null) as Record<string, unknown> | null,
      userMetadata: (data.user.user_metadata ?? null) as Record<string, unknown> | null,
      profileRowFound: Boolean(profile) && !profileError,
    });

    if (!registeredRole) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error:
          'This account does not have a role assigned yet. Please contact an administrator to assign Client or Developer access.',
      };
    }

    // Always route to the saved account role's dashboard regardless of the login toggle
    return {
      ok: true,
      role: registeredRole,
      redirectPath: getRoleHomePath(registeredRole),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to sign in right now.',
    };
  }
}

export async function signUpWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  captchaToken?: string;
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const emailRedirectTo = `${window.location.origin}/auth/callback?role=${params.role}&intent=signup`;

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        emailRedirectTo,
        data: {
          full_name: params.fullName.trim(),
          intended_role: params.role,
        },
        ...(params.captchaToken ? { captchaToken: params.captchaToken } : {}),
      },
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    // Supabase returns an obfuscated user with empty `identities` when the email already exists
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        error: 'An account with this email already exists. Please sign in instead.',
      };
    }

    if (!data.session) {
      return {
        ok: true,
        requiresEmailVerification: true,
        role: params.role,
        message: `Account created as ${formatRoleLabel(
          params.role
        )}. Check your email inbox to confirm your account before signing in.`,
      };
    }

    // Read back the authoritative role stored in backend (existing profiles are never overwritten)
    let storedRole: UserRole = params.role;
    if (data.user) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', data.user.id)
        .maybeSingle();

      const resolved = resolveAuthoritativeRole({
        profileRole: profile?.role,
        appMetadata: (data.user.app_metadata ?? null) as Record<string, unknown> | null,
        userMetadata: (data.user.user_metadata ?? null) as Record<string, unknown> | null,
        profileRowFound: Boolean(profile) && !profileError,
      });

      if (resolved.role) {
        storedRole = resolved.role;
      }
    }

    return {
      ok: true,
      role: storedRole,
      redirectPath: getRoleHomePath(storedRole),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to create your account.',
    };
  }
}

export async function requestPasswordReset(
  email: string,
  captchaToken?: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
      ...(captchaToken ? { captchaToken } : {}),
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    return {
      ok: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send password reset email.',
    };
  }
}

/**
 * Updates the password during a verified Supabase password-recovery session
 * (after the user clicks their email reset link). Never asks for current password.
 */
export async function updatePassword(newPassword: string): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        ok: false,
        error: 'Your password reset link is invalid or has expired. Please request a new reset link.',
      };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      return { ok: false, error: error.message };
    }

    return {
      ok: true,
      message: 'Your password has been updated. Redirecting to your workspace...',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to update your password.',
    };
  }
}

/**
 * Changes the password for an already logged-in user after securely verifying
 * their current password via reauthentication (required by Supabase Secure Password Change).
 */
export async function changePasswordWithReauth(
  currentPassword: string,
  newPassword: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: NOT_CONFIGURED_MESSAGE };
  }

  if (!currentPassword) {
    return { ok: false, error: 'Please enter your current password.' };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user?.email) {
      return {
        ok: false,
        error: 'Please sign in again before changing your password.',
      };
    }

    // Reauthenticate with current password before calling updateUser
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (reauthError) {
      const msg = reauthError.message.toLowerCase();
      if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
        const providers = (user.app_metadata?.providers as string[] | undefined) ?? [];
        const hasEmailProvider = providers.includes('email') || user.app_metadata?.provider === 'email';
        return {
          ok: false,
          error: hasEmailProvider
            ? 'Current password is incorrect. Please check and try again.'
            : 'If you signed up with Google, use "Forgot password" to set a password for email sign-in.',
        };
      }
      return { ok: false, error: reauthError.message };
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });

    if (updateError) {
      return { ok: false, error: updateError.message };
    }

    return {
      ok: true,
      message: 'Your password has been changed successfully.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to change your password.',
    };
  }
}

export async function signOutUser(): Promise<AuthActionResult> {
  if (usesClerk()) {
    try {
      const clerk = await getBrowserClerk();
      if (!clerk) return { ok: false, error: 'Clerk is unavailable. Retry signing out.' };
      await clerk.signOut({ redirectUrl: '/' });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not sign out. Please try again.' };
    }
  }
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to sign out.',
    };
  }
}
