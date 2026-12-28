export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirectPath?: string;
  requiresEmailVerification?: boolean;
  message?: string;
}

async function emailAction(payload: Record<string, unknown>): Promise<AuthActionResult> {
  try {
    const response = await fetch('/api/auth/email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    return await response.json();
  } catch {
    return { ok: false, error: 'Could not reach BriefResolve. Please try again.' };
  }
}

export function signInWithEmail(email: string, password: string) {
  return emailAction({ action: 'login', email, password });
}

export function signUpWithEmail(details: { fullName: string; email: string; password: string; acceptTerms: boolean }) {
  return emailAction({ ...details, action: 'signup' });
}

export function verifySignUpEmailCode(email: string, code: string) {
  return emailAction({ action: 'verify-signup', email, code });
}

export function resendSignInCode() {
  return emailAction({ action: 'resend-login' });
}

export function verifySignInCode(code: string) {
  return emailAction({ action: 'verify-login', code });
}

export function requestPasswordReset(email: string) {
  return emailAction({ action: 'recovery', email });
}

export function completePasswordReset(email: string, code: string, password: string) {
  return emailAction({ action: 'reset', email, code, password });
}

export function signOutUser() {
  return emailAction({ action: 'logout' });
}
