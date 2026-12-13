import { beneficiariesApi } from '../beneficiaries/api'
import { maskedAccount } from '../beneficiaries/format'
import type { Beneficiary } from '../beneficiaries/types'
import { formatNaira } from '../../utils/money'
import { walletsApi } from '../wallets/api'
import { MAX_LIMIT, MAX_PAGES, splitRulesApi } from './api'
import type { DestinationType, SplitRule } from './types'

export interface DestinationOption {
  id: string
  type: DestinationType
  name: string
  /** e.g. "Balance ₦300,000.00" or "Access Bank · •••• 6789". */
  detail: string | null
  /** The rule already assigned to this destination, if any (one rule per destination). */
  assignedRule: Pick<SplitRule, 'id' | 'name'> | null
  paused: boolean
}

async function allBeneficiaries(): Promise<Beneficiary[]> {
  const list: Beneficiary[] = []
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await beneficiariesApi.list({ page, status: 'all', search: '', limit: MAX_LIMIT })
    list.push(...result.items)
    if (!result.hasNext) break
  }
  return list
}

/**
 * Wallets (GET /wallets), beneficiaries (GET /beneficiaries) and every rule
 * (GET /split-rules), so destinations that already have a rule can be marked
 * and not offered again.
 */
export async function loadDestinations(): Promise<{ wallets: DestinationOption[]; beneficiaries: DestinationOption[]; rules: SplitRule[] }> {
  const [wallets, beneficiaries, rules] = await Promise.all([walletsApi.list(), allBeneficiaries(), splitRulesApi.all()])
  const assigned = (type: DestinationType, id: string, fallback: { id: string | null; name: string | null } | null) => {
    const rule = rules.find((r) => r.destinationId === id && (r.destinationType === type || r.destinationType === null))
    if (rule) return { id: rule.id, name: rule.name }
    // The destination itself may report its linked rule even if the rule list did not name it.
    return fallback ? { id: fallback.id ?? '', name: fallback.name ?? 'Existing rule' } : null
  }
  return {
    rules,
    wallets: wallets.map((w) => ({
      id: w.id,
      type: 'wallet',
      name: w.name,
      detail: `Balance ${formatNaira(w.balance)}`,
      assignedRule: assigned('wallet', w.id, w.rule),
      paused: false,
    })),
    beneficiaries: beneficiaries.map((b) => ({
      id: b.id,
      type: 'beneficiary',
      name: b.name,
      detail: [b.bankName, maskedAccount(b)].filter(Boolean).join(' · ') || null,
      assignedRule: assigned('beneficiary', b.id, b.rule),
      paused: b.status?.toLowerCase() === 'paused',
    })),
  }
}
