const rawBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!rawBaseUrl) {
  throw new Error(
    'VITE_API_BASE_URL is not set. Copy .env.example to .env.local and set it.',
  )
}

/** Backend origin, e.g. https://example.run.app (no trailing slash). */
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

/** Every backend route lives under this prefix. */
export const API_PREFIX = '/api/v1'
