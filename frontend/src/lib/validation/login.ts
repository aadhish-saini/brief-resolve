export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export type LoginFormErrors = Partial<Record<'email' | 'password', string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateLoginField(
  field: 'email' | 'password',
  values: Pick<LoginFormValues, 'email' | 'password'>
): string | undefined {
  const value = values[field];

  if (field === 'email') {
    const trimmed = value.trim();
    if (!trimmed) return 'Please enter your email address.';
    if (!EMAIL_REGEX.test(trimmed)) {
      return 'Please enter a valid email address (e.g. you@company.com).';
    }
    return undefined;
  }

  if (field === 'password') {
    if (!value) return 'Please enter your password.';
    return undefined;
  }

  return undefined;
}

export function validateLoginForm(
  values: Pick<LoginFormValues, 'email' | 'password'>
): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const emailError = validateLoginField('email', values);
  const passwordError = validateLoginField('password', values);
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  return errors;
}
