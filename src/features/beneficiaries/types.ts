/**
 * Beneficiary view models. Swagger documents the request bodies
 * (ResolveAccountDto, CreateBeneficiaryDto, UpdateBeneficiaryDto), GET /banks
 * ([{ code, name }]) and the resolve response
 * ({ bankCode, bankName, accountNumber, accountName }). Beneficiary and
 * transaction responses have no schema, so normalise.ts reads them
 * defensively. Amounts are in kobo.
 */
import type { LinkedRule } from '../wallets/types'

export type { Page } from '../../utils/pagination'

/** Statuses accepted by PATCH /beneficiaries/{id} (Swagger enum). */
export const BENEFICIARY_STATUSES = ['active', 'paused'] as const
export type BeneficiaryStatus = (typeof BENEFICIARY_STATUSES)[number]

/** List filter accepted by GET /beneficiaries?status= (Swagger enum). */
export type BeneficiaryStatusFilter = 'all' | BeneficiaryStatus

export interface Bank {
  code: string
  name: string
}

export interface ResolvedAccount {
  bankCode: string
  bankName: string | null
  accountNumber: string
  accountName: string
}

export interface Beneficiary {
  id: string
  /** Account holder name, as resolved by the backend. */
  name: string
  bankCode: string | null
  bankName: string | null
  /** Last four digits only; the full number is never kept for display. */
  accountLast4: string | null
  categoryId: string | null
  categoryName: string | null
  /** Raw backend status; only "active" and "paused" are documented. */
  status: string | null
  narration: string | null
  rule: LinkedRule | null
  totalAllocated: number | null
  createdAt: string | null
  updatedAt: string | null
}

export interface CreateBeneficiaryPayload {
  bankCode: string
  accountNumber: string
  categoryId: string
  narration?: string
}

export interface UpdateBeneficiaryPayload {
  categoryId?: string
  /** null clears the narration. */
  narration?: string | null
  status?: BeneficiaryStatus
}

export type TransferDirection = 'in' | 'out' | 'unknown'

export interface BeneficiaryTransaction {
  id: string
  /** Id for GET /transactions/{id} (transactionId or id); null when absent. */
  detailId: string | null
  description: string
  type: string | null
  /** Absolute kobo amount. */
  amount: number
  direction: TransferDirection
  status: string | null
  date: string | null
  reference: string | null
}
