import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadingState } from '../../components/ui/States'
import { useAuth } from './authContext'

function FullPageLoading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <LoadingState message="Checking your session…" />
    </div>
  )
}

/** Only signed-in users. Others go to /login and come back afterwards. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoading />
  if (status === 'unauthenticated') {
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
