const TOKEN_KEY = 'paysplit.accessToken'

/**
 * Keeps the access token in localStorage when the user chose
 * "Remember me", otherwise in sessionStorage (cleared when the tab closes).
 */
export const tokenStorage = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
  },
  set(token: string, remember: boolean): void {
    this.clear()
    const store = remember ? localStorage : sessionStorage
    store.setItem(TOKEN_KEY, token)
  },
  /**
   * Swaps in a new token (e.g. after a password change) in the same
   * storage the current one lives in, so "Remember me" is kept.
   */
  replace(token: string): void {
    const remember = localStorage.getItem(TOKEN_KEY) !== null
    this.set(token, remember)
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
  },
}
