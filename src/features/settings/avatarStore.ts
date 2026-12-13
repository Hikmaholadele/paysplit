import { useSyncExternalStore } from 'react'

/**
 * The profile photo URL shown in the app shell. GET /auth/me may not
 * include it, so the settings pages publish it here after the API
 * confirms an upload or removal. `undefined` means "not known yet"; the
 * shell then falls back to the signed-in user's fields. Kept in memory
 * only, never in browser storage.
 */
let current: string | null | undefined
const listeners = new Set<() => void>()

export function setShellAvatar(url: string | null | undefined): void {
  if (url === current) return
  current = url
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useShellAvatar(): string | null | undefined {
  return useSyncExternalStore(subscribe, () => current)
}
