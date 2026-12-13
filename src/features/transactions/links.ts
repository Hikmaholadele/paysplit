import type { Location } from 'react-router'

/** Route of the transaction detail / receipt page. */
export const transactionPath = (id: string) => `/transactions/${encodeURIComponent(id)}`

export interface DetailLinkState {
  /** Where "Back" returns to, including the list's filters and page. */
  backTo: string
  backLabel: string
}

export function detailLinkState(location: Pick<Location, 'pathname' | 'search'>, backLabel: string): DetailLinkState {
  return { backTo: `${location.pathname}${location.search}`, backLabel }
}

export function readDetailLinkState(state: unknown): DetailLinkState | null {
  if (typeof state !== 'object' || state === null) return null
  const { backTo, backLabel } = state as Partial<DetailLinkState>
  // Only same-app paths: never follow an absolute URL from history state.
  return typeof backTo === 'string' && backTo.startsWith('/') && !backTo.startsWith('//') && typeof backLabel === 'string' ? { backTo, backLabel } : null
}

export const directionText = (direction: 'in' | 'out' | 'unknown') => (direction === 'in' ? 'Money in' : direction === 'out' ? 'Money out' : 'Direction not given')
