import { isAxiosError } from 'axios'
import type { ApiError } from '../types/api'

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.'
const NETWORK_MESSAGE =
  'We could not reach PaySplit. Check your internet connection and try again.'

interface ErrorBody {
  code?: unknown
  message?: unknown
  error?: unknown
}

function pickMessage(body: ErrorBody | undefined): string | undefined {
  const message = body?.message
  if (typeof message === 'string' && message.trim()) return message
  // Validation errors may arrive as an array of messages.
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0]
  if (typeof body?.error === 'string') return body.error
  return undefined
}

/** Converts anything thrown by the API client into a predictable ApiError. */
export function toApiError(error: unknown): ApiError {
  if (isAxiosError(error)) {
    if (!error.response) {
      return { status: 0, message: NETWORK_MESSAGE }
    }
    const body = error.response.data as ErrorBody | undefined
    return {
      status: error.response.status,
      code: typeof body?.code === 'string' ? body.code : undefined,
      message: pickMessage(body) ?? FALLBACK_MESSAGE,
      details: body,
    }
  }
  return { status: 0, message: FALLBACK_MESSAGE, details: error }
}

/** Returns the value if it is already an ApiError, otherwise converts it. */
export function ensureApiError(value: unknown): ApiError {
  if (typeof value === 'object' && value !== null && 'status' in value && 'message' in value) {
    return value as ApiError
  }
  return toApiError(value)
}
