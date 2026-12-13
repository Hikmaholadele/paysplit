/** Normalised error shape used across the app for any failed API call. */
export interface ApiError {
  /** HTTP status, or 0 when the request never reached the server. */
  status: number
  /** Backend error code such as WALLET_NOT_EMPTY, when one is provided. */
  code?: string
  /** Human-readable message that is safe to show to the user. */
  message: string
  /** Raw response body, for debugging only. */
  details?: unknown
}

/** Query params shared by the backend's paginated list endpoints. */
export interface PaginationParams {
  page?: number
  limit?: number
}
