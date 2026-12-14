import { apiClient } from '../../api/client'
import { parseAccentOptions, parseCategories, parseWallet, parseWallets, parseWalletTransactions } from './normalise'
import type { AccentOption, Category, Page, Wallet, WalletPayload, WalletTransaction } from './types'

export const PAGE_SIZE = 10

export type WalletTxFilter = 'all' | 'allocated' | 'moved'
export type ActivityDirection = 'all' | 'in' | 'out'

export const walletsApi = {
  /** GET /wallets. */
  async list(): Promise<Wallet[]> {
    const { data } = await apiClient.get<unknown>('/wallets')
    return parseWallets(data)
  },

  /** GET /wallets/{id}. */
  async get(id: string): Promise<Wallet> {
    const { data } = await apiClient.get<unknown>(`/wallets/${encodeURIComponent(id)}`)
    const wallet = parseWallet(data)
    if (!wallet) throw { status: 0, message: 'This wallet could not be read. Please try again.' }
    return wallet
  },

  /** POST /wallets (CreateWalletDto). Returns the wallet when the API sends it back. */
  async create(body: Required<Pick<WalletPayload, 'name' | 'categoryId' | 'accentColor'>> & Pick<WalletPayload, 'targetAmount'>): Promise<Wallet | null> {
    const { data } = await apiClient.post<unknown>('/wallets', body)
    return parseWallet(data)
  },

  /** PATCH /wallets/{id} (UpdateWalletDto, all fields optional). */
  async update(id: string, body: WalletPayload): Promise<Wallet | null> {
    const { data } = await apiClient.patch<unknown>(`/wallets/${encodeURIComponent(id)}`, body)
    return parseWallet(data)
  },

  /** DELETE /wallets/{id}. Only empty wallets; the linked split rule is deleted too. */
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/wallets/${encodeURIComponent(id)}`)
  },

  /** POST /wallets/{id}/move: moves `amount` kobo back to the salary account. */
  async move(id: string, amount: number): Promise<void> {
    await apiClient.post(`/wallets/${encodeURIComponent(id)}/move`, { amount })
  },

  /** GET /wallets/{id}/transactions. */
  async transactions(id: string, page: number, filter: WalletTxFilter, search = ''): Promise<Page<WalletTransaction>> {
    const { data } = await apiClient.get<unknown>(`/wallets/${encodeURIComponent(id)}/transactions`, {
      params: { page, limit: PAGE_SIZE, filter, ...(search ? { search } : {}) },
    })
    return parseWalletTransactions(data, page, PAGE_SIZE)
  },

  /** GET /wallets/activity across every wallet. */
  async activity(page: number, direction: ActivityDirection, search = ''): Promise<Page<WalletTransaction>> {
    const { data } = await apiClient.get<unknown>('/wallets/activity', { params: { page, limit: PAGE_SIZE, direction, ...(search ? { search } : {}) } })
    return parseWalletTransactions(data, page, PAGE_SIZE)
  },

  /** GET /wallets/accent-colors. */
  async accentColours(): Promise<AccentOption[]> {
    const { data } = await apiClient.get<unknown>('/wallets/accent-colors')
    return parseAccentOptions(data)
  },
}

export const categoriesApi = {
  /** GET /categories: fixed list with stable ids (no auth). */
  async list(): Promise<Category[]> {
    const { data } = await apiClient.get<unknown>('/categories')
    return parseCategories(data)
  },
}
