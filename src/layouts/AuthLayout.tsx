import { Outlet } from 'react-router'
import { Logo } from '../components/Logo'

/** Signed-out shell: centred card on a plain background. */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10">
      <Logo />
      <main className="w-full max-w-md rounded-panel border border-border bg-surface p-6 sm:p-8">
        <Outlet />
      </main>
    </div>
  )
}
