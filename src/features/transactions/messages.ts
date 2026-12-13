import type { ApiError } from '../../types/api'

function common(error: ApiError): string | null {
  if (error.status === 0) return error.message
  if (error.status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (error.status >= 500) return 'PaySplit is having trouble right now. Please try again shortly.'
  return null
}

export function exportError(error: ApiError): string {
  if (error.status === 400 || error.status === 422) return `The statement could not be exported with these filters. ${error.message}`
  return common(error) ?? error.message
}

export function listError(error: ApiError): string {
  if (error.status === 400 || error.status === 422) return `These filters were not accepted. ${error.message}`
  return common(error) ?? 'Please try again.'
}
