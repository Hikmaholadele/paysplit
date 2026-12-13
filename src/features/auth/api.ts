import { apiClient } from '../../api/client'
import type {
  AuthUser,
  ChangePasswordRequest,
  LoginRequest,
  Onboarding,
  ResendCodeResponse,
  ResetPasswordRequest,
  SetPasswordRequest,
  SignupRequest,
  VerifyCodeRequest,
  VerifyEmailResponse,
} from './types'

/** A signed-in session as the app uses it. */
export interface Session {
  accessToken: string
  user: AuthUser | null
  onboarding: Onboarding | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

/**
 * Swagger describes the token as "token" (login) and "access token"
 * (password set/change) without naming the field, and the admin login
 * returns `accessToken`. Accept either name rather than guessing one.
 */
function readAccessToken(body: unknown): string {
  const data = asRecord(body)
  const token = data?.accessToken ?? data?.token
  if (typeof token !== 'string' || !token) {
    throw { status: 0, message: 'The server response did not include a session. Please try again.' }
  }
  return token
}

/** GET /auth/me returns "the current user with onboarding status". */
export function readUserAndOnboarding(body: unknown): Pick<Session, 'user' | 'onboarding'> {
  const data = asRecord(body)
  const user = asRecord(data?.user) ?? data
  const onboarding = asRecord(data?.onboarding) ?? asRecord(user?.onboarding)
  return { user: user as AuthUser | null, onboarding }
}

function toSession(body: unknown): Session {
  return { accessToken: readAccessToken(body), ...readUserAndOnboarding(body) }
}

export const authApi = {
  /** Step 1: creates the account and emails a 6-digit code. */
  async signup(body: SignupRequest): Promise<void> {
    await apiClient.post('/auth/signup', body)
  },

  /** Step 2: exchanges the emailed code for a short-lived setup token. */
  async verifyEmail(body: VerifyCodeRequest): Promise<VerifyEmailResponse> {
    const { data } = await apiClient.post('/auth/email/verify', body)
    const setupToken = asRecord(data)?.setupToken
    if (typeof setupToken !== 'string') {
      throw { status: 0, message: 'The server response did not include a setup token. Please try again.' }
    }
    return { setupToken }
  },

  /** Sends a new code unless the cooldown is still running. */
  async resendCode(email: string): Promise<ResendCodeResponse> {
    const { data } = await apiClient.post('/auth/email/resend', { email })
    const seconds = asRecord(data)?.resendAvailableInSeconds
    return { resendAvailableInSeconds: typeof seconds === 'number' ? seconds : undefined }
  },

  /** Step 3: sets the password using the setup token; signs the user in. */
  async setPassword(body: SetPasswordRequest, setupToken: string): Promise<Session> {
    const { data } = await apiClient.post('/auth/password/set', body, {
      headers: { Authorization: `Bearer ${setupToken}` },
    })
    return toSession(data)
  },

  async login(body: LoginRequest): Promise<Session> {
    const { data } = await apiClient.post('/auth/login', body)
    return toSession(data)
  },

  async me(): Promise<Pick<Session, 'user' | 'onboarding'>> {
    const { data } = await apiClient.get('/auth/me')
    return readUserAndOnboarding(data)
  },

  /** Revokes every access token for the user, on all devices. */
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout')
  },

  async forgotPassword(email: string): Promise<void> {
    await apiClient.post('/auth/password/forgot', { email })
  },

  /** Verifies the reset code, which unlocks /auth/password/reset. */
  async verifyResetCode(body: VerifyCodeRequest): Promise<void> {
    await apiClient.post('/auth/password/verify-code', body)
  },

  async resetPassword(body: ResetPasswordRequest): Promise<void> {
    await apiClient.post('/auth/password/reset', body)
  },

  /**
   * Settings → Security. Signs out other sessions and returns a fresh token
   * for this device. A 401 here means a wrong current password
   * (INVALID_CURRENT_PASSWORD), not an ended session, so it must not sign
   * the user out.
   */
  async changePassword(body: ChangePasswordRequest): Promise<string> {
    const { data } = await apiClient.post('/auth/password/change', body, { skipUnauthorizedHandler: true })
    return readAccessToken(data)
  },
}
