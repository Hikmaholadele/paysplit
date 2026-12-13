import type { ApiError } from '../../types/api'

/** Turns an ApiError into a message for an auth screen. */
export function authErrorMessage(error: ApiError, context: 'signup' | 'verify' | 'setPassword' | 'login' | 'resetCode' | 'reset' | 'generic'): string {
  if (error.status === 0) return error.message
  if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'

  switch (context) {
    case 'signup':
      if (error.status === 409) return 'An account with this email already exists. Sign in instead.'
      break
    case 'verify':
    case 'resetCode':
      if (error.status === 401) {
        return 'That code is invalid, expired or already used. Check your email or request a new code.'
      }
      break
    case 'setPassword':
      if (error.status === 401) return 'Your verification has expired. Please request a new code to continue.'
      if (error.status === 409) return 'A password is already set for this account. Please sign in.'
      break
    case 'login':
      if (error.status === 401) return 'Incorrect email or password.'
      break
    case 'reset':
      if (error.status === 401) return 'Your reset code has expired or was not verified. Please start again.'
      break
  }
  return error.message
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'status' in value && 'message' in value
}

export function toAuthError(value: unknown): ApiError {
  return isApiError(value) ? value : { status: 0, message: 'Something went wrong. Please try again.' }
}
