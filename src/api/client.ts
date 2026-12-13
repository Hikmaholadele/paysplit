import axios from 'axios'
import { API_BASE_URL, API_PREFIX } from '../config/env'
import { tokenStorage } from '../utils/tokenStorage'
import { toApiError } from './errors'

/**
 * Central HTTP client. Feature modules import `apiClient` and call
 * relative paths such as `apiClient.get('/wallets')`.
 *
 * - Adds `Authorization: Bearer <token>` when a token is stored.
 * - Rejects with a normalised ApiError instead of a raw Axios error.
 * - Calls the registered unauthorized handler on any 401.
 */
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

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error)
    if (apiError.status === 401 && onUnauthorized) {
      onUnauthorized()
    }
    return Promise.reject(apiError)
  },
)
