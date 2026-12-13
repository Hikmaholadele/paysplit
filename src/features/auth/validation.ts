/** Client-side checks mirroring the backend's documented rules. */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | undefined {
  if (!value.trim()) return 'Enter your email address.'
  if (!EMAIL_PATTERN.test(value.trim())) return 'Enter a valid email address, like name@example.com.'
  return undefined
}

export function validateName(value: string, label: string): string | undefined {
  if (!value.trim()) return `Enter your ${label}.`
  return undefined
}

/** Swagger: min 8 characters with uppercase, lowercase, a digit and a special character. */
export const passwordRules = [
  { id: 'length', label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { id: 'digit', label: 'One number', test: (v: string) => /\d/.test(v) },
  { id: 'special', label: 'One special character', test: (v: string) => /[^A-Za-z0-9]/.test(v) },
] as const

export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Create a password.'
  if (!passwordRules.every((rule) => rule.test(value))) return 'Your password does not meet all the requirements below.'
  return undefined
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Confirm your password.'
  if (password !== confirm) return 'Passwords do not match.'
  return undefined
}

export function validateCode(code: string): string | undefined {
  if (!/^\d{6}$/.test(code)) return 'Enter the 6-digit code from your email.'
  return undefined
}

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase()
}
