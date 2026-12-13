import { createContext, useContext } from 'react'
import type { Session } from './api'
import type { AuthUser, Onboarding } from './types'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

/** Why the user was last signed out, shown on the sign-in page. */
export type SignOutReason = 'expired' | 'signedOut' | null

export interface AuthContextValue {
  status: AuthStatus
  signOutReason: SignOutReason
  user: AuthUser | null
  onboarding: Onboarding | null
  /** Stores the token (localStorage if remember, else sessionStorage) and loads the user. */
  startSession: (session: Session, remember: boolean) => Promise<Onboarding | null>
  /** Calls the backend logout, then clears local state even if that call fails. */
  logout: () => Promise<void>
  /** Re-reads the current user and onboarding status from the API. */
  refresh: () => Promise<Onboarding | null>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.')
  return value
}
