import type { RegisterErrors, RegisterInput } from '../types/user';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateRegistration(input: RegisterInput): RegisterErrors {
  const errors: RegisterErrors = {};

  if (input.name.trim().length < 2) {
    errors.name = 'Name must contain at least 2 characters.';
  }

  if (!EMAIL_PATTERN.test(normalizeEmail(input.email))) {
    errors.email = 'Enter a valid email address.';
  }

  if (input.password.length < 8) {
    errors.password = 'Password must contain at least 8 characters.';
  }

  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
