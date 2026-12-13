import { apiClient } from '../../api/client'
import type { Page } from '../../utils/pagination'
import { parseBanks, parseBeneficiary, parseBeneficiaryPage, parseBeneficiaryTransactions, parseResolvedAccount } from './normalise'
import type {
  Bank,
  Beneficiary,
  BeneficiaryStatusFilter,
  BeneficiaryTransaction,
  CreateBeneficiaryPayload,
  ResolvedAccount,
  UpdateBeneficiaryPayload,
} from './types'

export const BENEFICIARY_PAGE_SIZE = 10

const path = (id: string) => `/beneficiaries/${encodeURIComponent(id)}`

export const banksApi = {
  /** GET /banks: [{ code, name }], cached by the backend for 24 hours. */
  async list(): Promise<Bank[]> {
    const { data } = await apiClient.get<unknown>('/banks')
    return parseBanks(data)
  },
}

export const beneficiariesApi = {
  /** GET /beneficiaries?page&limit&status&search. */
  async list(params: { page: number; status: BeneficiaryStatusFilter; search: string; limit?: number }): Promise<Page<Beneficiary>> {
    const search = params.search.trim()
    const limit = params.limit ?? BENEFICIARY_PAGE_SIZE
    const { data } = await apiClient.get<unknown>('/beneficiaries', {
      params: { page: params.page, limit, status: params.status, ...(search ? { search } : {}) },
    })
    return parseBeneficiaryPage(data, params.page, limit)
  },

  /** POST /beneficiaries/resolve: looks up the account holder's name. */
  async resolve(body: { bankCode: string; accountNumber: string }): Promise<ResolvedAccount> {
    const { data } = await apiClient.post<unknown>('/beneficiaries/resolve', body)
    const account = parseResolvedAccount(data, body)
    if (!account) throw { status: 0, message: 'We could not confirm the account name. Please try again.' }
    return account
  },

  /** POST /beneficiaries. The backend resolves the account name itself; it is never sent. */
  async create(body: CreateBeneficiaryPayload): Promise<Beneficiary | null> {
    const { data } = await apiClient.post<unknown>('/beneficiaries', body)
    return parseBeneficiary(data)
  },

  /** GET /beneficiaries/{id}. */
  async get(id: string): Promise<Beneficiary> {
    const { data } = await apiClient.get<unknown>(path(id))
    const beneficiary = parseBeneficiary(data)
    if (!beneficiary) throw { status: 0, message: 'This beneficiary could not be read. Please try again.' }
    return beneficiary
  },

  /** PATCH /beneficiaries/{id}: category, narration, or pause/resume. */
  async update(id: string, body: UpdateBeneficiaryPayload): Promise<Beneficiary | null> {
    const { data } = await apiClient.patch<unknown>(path(id), body)
    return parseBeneficiary(data)
  },

  /** DELETE /beneficiaries/{id}. Its split rule is deleted too. */
  async remove(id: string): Promise<void> {
    await apiClient.delete(path(id))
  },

  /** GET /beneficiaries/{id}/transactions?page&limit&search. */
  async transactions(id: string, page: number, search: string): Promise<Page<BeneficiaryTransaction>> {
    const term = search.trim()
    const { data } = await apiClient.get<unknown>(`${path(id)}/transactions`, {
      params: { page, limit: BENEFICIARY_PAGE_SIZE, ...(term ? { search: term } : {}) },
    })
    return parseBeneficiaryTransactions(data, page, BENEFICIARY_PAGE_SIZE)
  },
}
