import type { ApiError } from '../../types/api'

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

/** Field and form errors for create/edit. */
export function walletFormError(error: ApiError): { field?: 'name' | 'categoryId' | 'targetAmount'; message: string } {
  if (error.code === 'WALLET_NAME_TAKEN' || error.status === 409) {
    return { field: 'name', message: 'You already have a wallet with this name. Choose a different name.' }
  }
  if (error.code === 'INVALID_CATEGORY') return { field: 'categoryId', message: 'Choose a category from the list.' }
  return { message: common(error) ?? error.message }
}

export function deleteWalletError(error: ApiError): string {
  if (error.code === 'WALLET_NOT_EMPTY' || error.status === 409) {
    return 'This wallet still has money in it. Move the full balance back to your salary account, then delete it.'
  }
  if (error.status === 404) return 'This wallet no longer exists. It may have been deleted already.'
  return common(error) ?? error.message
}

export function moveFundsError(error: ApiError): string {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    return 'This wallet does not have enough available balance for that amount. Refresh to see the latest balance.'
  }
  if (error.code === 'KYC_REQUIRED' || error.status === 403) {
    return 'Moving money is not available on your account yet. Complete identity verification first.'
  }
  if (error.status === 422) return error.message
  return common(error) ?? error.message
}
