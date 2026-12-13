/**
 * Auth types. The backend's Swagger documents request bodies precisely but
 * gives no response schemas, so response types only name the fields the
 * Swagger descriptions mention and keep everything else open.
 */

export interface SignupRequest {
  firstName: string
  lastName: string
  email: string
}

export interface VerifyCodeRequest {
  email: string
  code: string
}

export interface SetPasswordRequest {
  password: string
  confirmPassword: string
}

export interface LoginRequest {
  email: string
  password: string
  rememberMe: boolean
}

export interface ResetPasswordRequest {
  email: string
  newPassword: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

/** The signed-in user. Only the signup fields are known for certain. */
export interface AuthUser {
  firstName?: string
  lastName?: string
  email?: string
  [key: string]: unknown
}

/** Onboarding status as returned by the API. Its shape is not documented. */
export type Onboarding = Record<string, unknown>

/** Response of POST /auth/email/verify: "Returns a short-lived setupToken". */
export interface VerifyEmailResponse {
  setupToken: string
}

/** Response of POST /auth/email/resend. */
export interface ResendCodeResponse {
  resendAvailableInSeconds?: number
}
