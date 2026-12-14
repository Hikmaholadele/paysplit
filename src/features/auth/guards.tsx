import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from './authContext'
import { LandingPage } from '../landing/LandingPage'

function FullPageLoading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <LoadingState message="Checking your session…" />
    </div>
  )
}

/** Only signed-in users. Others go to /login and come back afterwards. */
export function RequireAuth() {
  const { status, signOutReason } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoading />
  if (status === 'unauthenticated') {
    // Signed-out visitors to the home page see the landing page; someone who
    // has just signed out (or whose session expired) goes to sign in instead.
    if (location.pathname === '/' && !signOutReason) return <LandingPage />
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

/** Only signed-out users (login, signup, password reset). */
export function RequireGuest() {
  const { status } = useAuth()
  if (status === 'loading') return <FullPageLoading />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}
