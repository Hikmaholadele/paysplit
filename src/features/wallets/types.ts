/**
 * Wallet view models. Swagger documents the request bodies (CreateWalletDto,
 * UpdateWalletDto, MoveWalletFundsDto) and GET /categories
 * ([{ id, name, slug }], confirmed live). Wallet responses have no schema,
 * so normalise.ts reads them defensively. Amounts are in kobo.
 */

/** Accent colours accepted by POST/PATCH /wallets (Swagger enum). */
export const ACCENT_COLOURS = ['green', 'orange', 'purple', 'blue', 'red', 'yellow', 'teal', 'pink'] as const
export type AccentColour = (typeof ACCENT_COLOURS)[number] | (string & {})

export interface Category {
  id: string
  name: string
  slug: string
}

export interface AccentOption {
  value: AccentColour
  label: string
  /** Hex from the API if it sends one, otherwise the app's swatch. */
  hex: string
}

export interface LinkedRule {
  id: string | null
  name: string | null
  status: string | null
  /** e.g. "percentage" or "fixed". */
  method: string | null
  /** Percent or kobo, as the API sends it. */
  value: number | null
}

export interface Wallet {
  id: string
  name: string
  categoryId: string | null
  categoryName: string | null
  accentColor: AccentColour | null
  balance: number
  targetAmount: number | null
  /** Goal progress 0-100, from the API or computed from balance/target. */
  progress: number | null
  totalAllocated: number | null
  totalMovedBack: number | null
  rule: LinkedRule | null
  createdAt: string | null
  updatedAt: string | null
}

export interface WalletPayload {
  name?: string
  categoryId?: string
  accentColor?: AccentColour
  /** Kobo, or null for "No targeted amount". */
  targetAmount?: number | null
}

export type WalletTxDirection = 'in' | 'out' | 'unknown'

export interface WalletTransaction {
  id: string
  description: string
  walletName: string | null
  type: string | null
  category: string | null
  /** Absolute kobo amount. */
  amount: number
  /** From the wallet's point of view: in = allocated to it, out = moved back. */
  direction: WalletTxDirection
  status: string | null
  date: string | null
  reference: string | null
}

export interface Page<T> {
  items: T[]
  page: number
  /** Whether another page exists, from meta or inferred from a full page. */
  hasNext: boolean
  total: number | null
}
