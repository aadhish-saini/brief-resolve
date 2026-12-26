export interface RegisterFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type RegisterFormErrors = Partial<Record<keyof RegisterFormValues, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const MIN_PASSWORD_LENGTH = 8;

export function validateRegisterField(
  field: keyof RegisterFormValues,
  values: RegisterFormValues
): string | undefined {
  const value = values[field];

  switch (field) {
    case 'fullName': {
      const trimmed = value.trim();
      if (!trimmed) return 'Please enter your full name.';
      if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
      return undefined;
    }

    case 'email': {
      const trimmed = value.trim();
      if (!trimmed) return 'Please enter your email address.';
      if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address (e.g. you@company.com).';
      return undefined;
    }

    case 'password': {
      if (!value) return 'Please create a password.';
      if (value.length < MIN_PASSWORD_LENGTH) {
        return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
      }
      return undefined;
    }

    case 'confirmPassword': {
      if (!value) return 'Please confirm your password.';
      if (value !== values.password) return 'Passwords do not match.';
      return undefined;
    }

    default:
      return undefined;
  }
}

export function validateRegisterForm(values: RegisterFormValues): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  (Object.keys(values) as Array<keyof RegisterFormValues>).forEach((field) => {
    const error = validateRegisterField(field, values);
    if (error) errors[field] = error;
  });
  return errors;
}
