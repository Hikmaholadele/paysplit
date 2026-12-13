import type { ApiError } from '../../types/api'

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

export function personalDetailsError(error: ApiError): string {
  if (error.code === 'NAME_LOCKED' || error.status === 409) {
    return 'Your name is locked because your identity has been verified. Contact support to change it.'
  }
  if (error.code === 'INVALID_PHONE') return 'That phone number is not valid. Use international format, like +234 803 123 4567.'
  return common(error) ?? error.message
}

export function profileImageError(error: ApiError): string {
  if (error.status === 413) return 'This image is larger than 5 MB. Choose a smaller one.'
  if (error.status === 422) return 'Choose a PNG, JPG or WebP image.'
  return common(error) ?? error.message
}

export function preferencesError(error: ApiError): string {
  return common(error) ?? error.message
}

/** Never echoes the request; the backend's message is shown only for unknown errors. */
export function changePasswordError(error: ApiError): string {
  if (error.code === 'INVALID_CURRENT_PASSWORD') return 'Your current password is incorrect.'
  if (error.code === 'PASSWORD_UNCHANGED' || error.status === 409) {
    return 'Your new password must be different from your current password.'
  }
  if (error.status === 401) return 'Your current password is incorrect.'
  if (error.status === 400 || error.status === 422) return 'Your new password does not meet the requirements.'
  return common(error) ?? 'We could not change your password. Please try again.'
}

export function incomeError(error: ApiError): string {
  if (error.status === 400 || error.status === 422) return 'Check your income details and try again.'
  return common(error) ?? error.message
}
