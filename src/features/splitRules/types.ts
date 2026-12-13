/**
 * Split rule view models. Swagger documents the request bodies
 * (CreateSplitRuleDto, UpdateSplitRuleDto) and that POST returns
 * { rule, onboarding }. Rule responses have no schema, so normalise.ts
 * reads them defensively. Fixed values are in kobo; percentages are percent
 * with up to two decimals.
 */
export type { Page } from '../../utils/pagination'

export const DESTINATION_TYPES = ['wallet', 'beneficiary'] as const
export type DestinationType = (typeof DESTINATION_TYPES)[number]

export const RULE_METHODS = ['fixed', 'percentage'] as const
export type RuleMethod = (typeof RULE_METHODS)[number]

export const RULE_STATUSES = ['active', 'paused'] as const
export type RuleStatus = (typeof RULE_STATUSES)[number]
export type RuleStatusFilter = 'all' | RuleStatus

/** Swagger: "Lower runs first (1 before 10). 1-100." */
export const PRIORITY_MIN = 1
export const PRIORITY_MAX = 100
/** Swagger: name maxLength 80. */
export const RULE_NAME_MAX = 80

export interface SplitRule {
  id: string
  name: string
  priority: number | null
  destinationType: DestinationType | null
  destinationId: string | null
  destinationName: string | null
  method: RuleMethod | null
  /** Kobo for fixed, percent for percentage. */
  value: number | null
  /** Raw backend status; only "active" and "paused" are documented. */
  status: string | null
  allocatedThisMonth: number | null
  totalAllocated: number | null
  lastRunAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface CreateRulePayload {
  name: string
  priority: number
  destinationType: DestinationType
  walletId?: string
  beneficiaryId?: string
  method: RuleMethod
  value: number
  status: RuleStatus
}

export interface UpdateRulePayload {
  name?: string
  priority?: number
  /** Always sent together with value. */
  method?: RuleMethod
  value?: number
  status?: RuleStatus
}
