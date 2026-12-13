import { apiClient } from '../../api/client'
import type { Page } from '../../utils/pagination'
import { parseSplitSummary } from '../dashboard/normalise'
import type { SplitSummary } from '../dashboard/types'
import { parseRule, parseRulePage } from './normalise'
import type { CreateRulePayload, RuleStatusFilter, SplitRule, UpdateRulePayload } from './types'

export const RULES_PAGE_SIZE = 10
/** Largest page the API allows (limit 1-100). */
export const MAX_LIMIT = 100
/** Safety cap when reading every rule or beneficiary (100 x 10 = 1,000). */
export const MAX_PAGES = 10

const path = (id: string) => `/split-rules/${encodeURIComponent(id)}`

export const splitRulesApi = {
  /** GET /split-rules/summary. */
  async summary(): Promise<SplitSummary> {
    const { data } = await apiClient.get<unknown>('/split-rules/summary')
    return parseSplitSummary(data)
  },

  /** GET /split-rules?page&limit&status&search (priority order). */
  async list(params: { page: number; status: RuleStatusFilter; search: string; limit?: number }): Promise<Page<SplitRule>> {
    const search = params.search.trim()
    const limit = params.limit ?? RULES_PAGE_SIZE
    const { data } = await apiClient.get<unknown>('/split-rules', {
      params: { page: params.page, limit, status: params.status, ...(search ? { search } : {}) },
    })
    return parseRulePage(data, params.page, limit)
  },

  /** Every rule, all statuses, to find destinations that already have one. */
  async all(): Promise<SplitRule[]> {
    const rules: SplitRule[] = []
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const result = await splitRulesApi.list({ page, status: 'all', search: '', limit: MAX_LIMIT })
      rules.push(...result.items)
      if (!result.hasNext) break
    }
    return rules
  },

  /** GET /split-rules/{id}. */
  async get(id: string): Promise<SplitRule> {
    const { data } = await apiClient.get<unknown>(path(id))
    const rule = parseRule(data)
    if (!rule) throw { status: 0, message: 'This rule could not be read. Please try again.' }
    return rule
  },

  /** POST /split-rules. Returns { rule, onboarding }; the rule when readable. */
  async create(body: CreateRulePayload): Promise<SplitRule | null> {
    const { data } = await apiClient.post<unknown>('/split-rules', body)
    return parseRule(data)
  },

  /** PATCH /split-rules/{id}. Swagger: send method and value together when changing the allocation. */
  async update(id: string, body: UpdateRulePayload): Promise<SplitRule | null> {
    if ((body.method === undefined) !== (body.value === undefined)) {
      throw { status: 0, message: 'The allocation method and value must be changed together.' }
    }
    const { data } = await apiClient.patch<unknown>(path(id), body)
    return parseRule(data)
  },

  /** DELETE /split-rules/{id}. */
  async remove(id: string): Promise<void> {
    await apiClient.delete(path(id))
  },
}
