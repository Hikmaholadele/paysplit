/**
 * Holds the short-lived setup token between "verify email" and "set
 * password". Kept in memory only (never in browser storage), so a page
 * refresh means the user requests a fresh code.
 */
let pending: { email: string; setupToken: string } | null = null

export const pendingSetup = {
  set(email: string, setupToken: string) {
    pending = { email, setupToken }
  },
  get() {
    return pending
  },
  clear() {
    pending = null
  },
}
