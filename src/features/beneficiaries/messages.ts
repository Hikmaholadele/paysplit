import type { ApiError } from '../../types/api'

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (error.code === 'BANK_LOOKUP_UNAVAILABLE' || error.status === 503) {
    return 'Bank lookup is unavailable right now. Please try again in a few minutes.'
  }
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

export type BeneficiaryField = 'bankCode' | 'accountNumber' | 'categoryId' | 'narration'

/** Errors from POST /beneficiaries/resolve. */
export function resolveError(error: ApiError): { field?: BeneficiaryField; message: string } {
  if (error.code === 'ACCOUNT_NOT_FOUND') {
    return { field: 'accountNumber', message: 'We could not find this account at the selected bank. Check the number and bank.' }
  }
  if (error.code === 'UNKNOWN_BANK') return { field: 'bankCode', message: 'This bank is not supported. Choose another bank.' }
  if (error.status === 422 || error.status === 400) {
    return { field: 'accountNumber', message: 'This account could not be verified. Check the number and bank.' }
  }
  return { message: common(error) ?? error.message }
}

/** Errors from POST /beneficiaries and PATCH /beneficiaries/{id}. */
export function beneficiaryFormError(error: ApiError): { field?: BeneficiaryField; message: string } {
  if (error.code === 'BENEFICIARY_EXISTS' || error.status === 409) {
    return { field: 'accountNumber', message: 'This account is already one of your beneficiaries.' }
  }
  if (error.code === 'INVALID_CATEGORY') return { field: 'categoryId', message: 'Choose a category from the list.' }
  if (error.code === 'ACCOUNT_NOT_FOUND' || error.code === 'UNKNOWN_BANK') return resolveError(error)
  if (error.status === 404) return { message: 'This beneficiary no longer exists. It may have been deleted.' }
  return { message: common(error) ?? error.message }
}

export function deleteBeneficiaryError(error: ApiError): string {
  if (error.status === 404) return 'This beneficiary no longer exists. It may have been deleted already.'
  return common(error) ?? error.message
}

/** Generic load error copy for the bank list. */
export function banksError(error: ApiError): string {
  return common(error) ?? 'The bank list could not be loaded.'
}
