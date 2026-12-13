import { Outlet } from 'react-router'
import { AuthProvider } from './AuthProvider'

/** Root route element: makes the auth session available to every page. */
export function AuthRoot() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
