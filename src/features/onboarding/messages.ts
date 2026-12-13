import type { ApiError } from '../../types/api'
import { ID_LABELS } from './validation'
import type { NigeriaIdMethod } from './types'

/** Removes anything that looks like an identity number from a backend message. */
export function redactIdentifiers(message: string): string {
  return message.replace(/\d{8,}/g, '•••••')
}

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.status === 413) return 'This image is too large. The maximum size is 2 MB.'
  if (error.status === 429 || error.code === 'ATTEMPTS_EXCEEDED') {
    return 'You have reached the limit of verification attempts for today. Please try again tomorrow.'
  }
  if (error.status === 503 || error.code === 'PROVIDER_UNAVAILABLE') {
    return 'Our verification partner is unavailable right now. Please try again in a few minutes.'
  }
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

function fallback(error: ApiError): string {
  return redactIdentifiers(error.message)
}

export function profileErrorMessage(error: ApiError): string {
  return common(error) ?? fallback(error)
}

/** Messages for POST /kyc/identity/nigeria and POST /salary-account/identity. */
export function nigeriaIdentityErrorMessage(error: ApiError, method: NigeriaIdMethod): string {
  const label = ID_LABELS[method]
  const shared = common(error)
  if (shared) return shared
  switch (error.code) {
    case 'IDENTITY_NOT_FOUND':
      return `We could not find a record for that ${label}. Check the number and try again.`
    case 'NAME_MISMATCH':
      return `The name on this ${label} does not match the name on your PaySplit account. Use your own ${label}, or contact support if your name has changed.`
    case 'DOB_MISMATCH':
      return `The date of birth on this ${label} does not match your verified details.`
    case 'ID_ALREADY_USED':
      return `This ${label} is already linked to another PaySplit account.`
    case 'SALARY_ACCOUNT_IDENTITY_NOT_NEEDED':
      return 'Your salary account does not need an extra ID any more. Refresh to see its latest status.'
  }
  if (error.status === 422) return `We could not verify this ${label}. Check the number and try again.`
  return fallback(error)
}

export function documentErrorMessage(error: ApiError): string {
  const shared = common(error)
  if (shared) return shared
  const code = (error.code ?? '').toUpperCase()
  if (code.includes('MISMATCH')) {
    return 'The name on this document does not match the name on your PaySplit account.'
  }
  if (error.status === 422) {
    return 'We could not verify this document. Make sure the photo is sharp, all four corners are visible and the document has not expired.'
  }
  return fallback(error)
}

export type LivenessFailure = 'no_face' | 'not_live' | 'mismatch' | 'identity_incomplete' | 'other'

/**
 * Classifies a liveness failure. Swagger lists 422 for "no face, not live,
 * or face mismatch (see code)" without naming the codes, so the code (or
 * message) is matched by keyword.
 */
export function classifyLivenessError(error: ApiError): LivenessFailure {
  if (error.status === 409) return 'identity_incomplete'
  if (error.status !== 422) return 'other'
  const text = `${error.code ?? ''} ${error.message}`.toUpperCase()
  if (text.includes('MISMATCH') || text.includes('MATCH')) return 'mismatch'
  if (text.includes('LIVE') || text.includes('SPOOF')) return 'not_live'
  if (text.includes('FACE')) return 'no_face'
  return 'other'
}

export function livenessErrorMessage(error: ApiError): { title: string; message: string } {
  switch (classifyLivenessError(error)) {
    case 'no_face':
      return {
        title: 'We could not find a face',
        message: 'Make sure your whole face is in the frame, well lit and not covered, then try again.',
      }
    case 'not_live':
      return {
        title: 'Liveness check failed',
        message: 'Take a new photo of yourself now. Photos of a screen or a printed picture cannot be accepted.',
      }
    case 'mismatch':
      return {
        title: 'Your selfie does not match your ID',
        message: 'The face in your selfie does not match the photo on your identity record. Take a clear photo of yourself and try again.',
      }
    case 'identity_incomplete':
      return {
        title: 'Identity step not finished',
        message: 'Please complete identity verification before the liveness check.',
      }
    default:
      return { title: 'Verification did not go through', message: common(error) ?? fallback(error) }
  }
}
