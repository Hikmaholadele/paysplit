import axios, { isAxiosError } from 'axios'
import { API_BASE_URL, API_PREFIX } from '../config/env'
import { tokenStorage } from '../utils/tokenStorage'
import { toApiError } from './errors'

/**
 * Central HTTP client. Feature modules import `apiClient` and call
 * relative paths such as `apiClient.get('/wallets')`.
 *
 * - Adds `Authorization: Bearer <token>` when a token is stored.
 * - Rejects with a normalised ApiError instead of a raw Axios error.
 * - Calls the registered unauthorized handler when a request made with
 *   the stored session token gets a 401 (the session expired or was
 *   revoked). A 401 from a login attempt or a setup token does not count.
 */
declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Set when a 401 does not mean the session ended, e.g. a wrong current
     * password on POST /auth/password/change. The error is still returned.
     */
    skipUnauthorizedHandler?: boolean
  }
}

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}${API_PREFIX}`,
  timeout: 30_000,
  headers: { Accept: 'application/json' },
})

let onUnauthorized: (() => void) | null = null

/** Lets the app decide what a 401 means (e.g. clear session, go to login). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

function usedSessionToken(error: unknown): boolean {
  const token = tokenStorage.get()
  if (!token || !isAxiosError(error)) return false
  if (error.config?.skipUnauthorizedHandler) return false
  return error.config?.headers?.Authorization === `Bearer ${token}`
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error)
    if (apiError.status === 401 && onUnauthorized && usedSessionToken(error)) {
      onUnauthorized()
    }
    return Promise.reject(apiError)
  },
)
