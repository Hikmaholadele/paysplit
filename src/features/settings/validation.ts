/** Client-side checks for settings forms. The backend validates again on save. */

export const PROFILE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export const PROFILE_IMAGE_ACCEPT = PROFILE_IMAGE_TYPES.join(',')
/** Swagger: "max 5MB". */
export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export function validateProfileImage(file: File): string | undefined {
  if (!(PROFILE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Choose a PNG, JPG or WebP image.'
  }
  if (file.size > PROFILE_IMAGE_MAX_BYTES) return 'This image is larger than 5 MB. Choose a smaller one.'
  if (file.size === 0) return 'This file is empty. Choose another image.'
  return undefined
}

export function validatePersonName(value: string, label: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return `Enter your ${label}.`
  if (trimmed.length > 100) return `Your ${label} must be 100 characters or fewer.`
  return undefined
}

/**
 * Swagger: "International format, or local format for the country chosen
 * at KYC". Any country is allowed, so this only checks the shape: an
 * optional leading +, then digits with spaces, dashes, dots or brackets,
 * 7 to 15 digits in total (the E.164 maximum).
 */
export function validatePhone(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter your phone number.'
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return 'Use digits, with an optional + and country code at the start.'
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return 'Enter a phone number with 7 to 15 digits.'
  return undefined
}

/** Strips separators, keeping a leading +. */
export function normalisePhone(value: string): string {
  const trimmed = value.trim()
  return (trimmed.startsWith('+') ? '+' : '') + trimmed.replace(/\D/g, '')
}

/** Swagger: employerName required, max 120 characters. */
export function validateEmployer(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter your employer’s name.'
  if (trimmed.length > 120) return 'Employer name must be 120 characters or fewer.'
  return undefined
}

/** Swagger: paydayDay 1–31; 31 means the last day of shorter months. */
export function validatePaydayDay(value: string): string | undefined {
  if (!value) return 'Choose the day of the month you are usually paid.'
  const day = Number(value)
  if (!Number.isInteger(day) || day < 1 || day > 31) return 'Choose a day between 1 and 31.'
  return undefined
}
