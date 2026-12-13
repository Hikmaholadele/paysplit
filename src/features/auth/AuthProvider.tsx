import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler } from '../../api/client'
import { tokenStorage } from '../../utils/tokenStorage'
import { resetUnreadCount } from '../notifications/unreadStore'
import { setShellAvatar } from '../settings/avatarStore'
import { authApi, type Session } from './api'
import { AuthContext, type AuthContextValue, type AuthStatus, type SignOutReason } from './authContext'
import type { AuthUser, Onboarding } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() => (tokenStorage.get() ? 'loading' : 'unauthenticated'))
  const [user, setUser] = useState<AuthUser | null>(null)
  const [onboarding, setOnboarding] = useState<Onboarding | null>(null)
  const [signOutReason, setSignOutReason] = useState<SignOutReason>(null)

  // Clearing the session flips status to 'unauthenticated'; RequireAuth then
  // redirects to /login (remembering the page), where the reason is shown.
  const clear = useCallback((reason: SignOutReason = null) => {
    tokenStorage.clear()
    // In-memory shell state of the previous user.
    resetUnreadCount()
    setShellAvatar(undefined)
    setUser(null)
    setOnboarding(null)
    setSignOutReason(reason)
    setStatus('unauthenticated')
  }, [])

  const refresh = useCallback(async () => {
    const me = await authApi.me()
    setUser(me.user)
    setOnboarding(me.onboarding)
    setStatus('authenticated')
    return me.onboarding
  }, [])

  // Restore the session on page load if a token is stored.
  useEffect(() => {
    if (!tokenStorage.get()) return
    let cancelled = false
    authApi
      .me()
      .then((me) => {
        if (cancelled) return
        setUser(me.user)
        setOnboarding(me.onboarding)
        setStatus('authenticated')
      })
      .catch((error: { status?: number }) => {
        if (cancelled) return
        // A rejected token ends the session. Other failures (offline, server
        // error) keep it, so a brief outage does not sign the user out.
        if (error?.status === 401) clear('expired')
        else setStatus('authenticated')
      })
    return () => {
      cancelled = true
    }
  }, [clear])

  // Any 401 on a request made with the session token means it expired or
  // was revoked: clear the session and send the user to sign in.
  useEffect(() => {
    setUnauthorizedHandler(() => clear('expired'))
    return () => setUnauthorizedHandler(null)
  }, [clear])

  const startSession = useCallback(
    async (session: Session, remember: boolean) => {
      tokenStorage.set(session.accessToken, remember)
      setSignOutReason(null)
      setUser(session.user)
      setOnboarding(session.onboarding)
      try {
        return await refresh()
      } catch {
        // Keep the data from the login response if /auth/me is unavailable.
        setStatus('authenticated')
        return session.onboarding
      }
    },
    [refresh],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // The local session is cleared regardless.
    }
    clear('signedOut')
  }, [clear])

  const value = useMemo<AuthContextValue>(
    () => ({ status, signOutReason, user, onboarding, startSession, logout, refresh }),
    [status, signOutReason, user, onboarding, startSession, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
