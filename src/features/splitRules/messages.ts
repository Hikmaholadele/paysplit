import type { ApiError } from '../../types/api'

export type RuleField = 'name' | 'priority' | 'destination' | 'value'

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.code === 'KYC_REQUIRED' || error.status === 403) {
    return 'Split rules cannot be activated on your account yet. Complete identity verification first.'
  }
  if (error.status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

/** Errors from POST and PATCH /split-rules. */
export function ruleFormError(error: ApiError): { field?: RuleField; message: string } {
  switch (error.code) {
    case 'DESTINATION_HAS_RULE':
      return { field: 'destination', message: 'This destination already has a split rule. Each wallet or beneficiary can have only one rule.' }
    case 'DESTINATION_NOT_FOUND':
      return { field: 'destination', message: 'This wallet or beneficiary no longer exists. Choose another destination.' }
    case 'ALLOCATION_EXCEEDS_SALARY':
      return { field: 'value', message: 'Together with your other rules, this allocation is more than your salary. Lower the amount or percentage.' }
    case 'INVALID_RULE_VALUE':
      return { field: 'value', message: 'This allocation value is not accepted. Check the amount or percentage and try again.' }
  }
  if (error.status === 409) return { field: 'destination', message: 'This destination already has a split rule.' }
  if (error.status === 404) return { message: 'This rule no longer exists. It may have been deleted.' }
  return { message: common(error) ?? error.message }
}

export function deleteRuleError(error: ApiError): string {
  if (error.status === 404) return 'This rule no longer exists. It may have been deleted already.'
  return common(error) ?? error.message
}
