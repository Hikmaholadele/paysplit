import { Link, Outlet } from 'react-router'
import { Logo } from '../components/Logo'

/**
 * Signed-out shell. The designs show the auth forms as white modal cards
 * over the dark marketing hero; this keeps that look with a dark gradient.
 */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top_right,#0d3a5c_0%,#0b1520_55%,#05080c_100%)]">
      <header className="mx-auto flex w-full max-w-7xl items-center px-4 py-5 sm:px-8">
        <Link to="/login" aria-label="PaySplit home">
          <Logo inverted />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-10 pt-4 sm:items-center sm:pt-0">
        <div className="w-full max-w-lg rounded-panel bg-surface p-6 shadow-xl sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
