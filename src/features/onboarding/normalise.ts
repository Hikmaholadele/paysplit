import type {
  FundingAccount,
  KycCountry,
  KycOverallStatus,
  KycStatus,
  KycStepId,
  KycStepState,
  SalaryAccount,
  SalaryAccountStatus,
  SetupChecklistItem,
  SetupProgress,
} from './types'

/*
 * Readers for API responses whose shape Swagger does not document.
 *
 * Documented facts used here:
 * - GET /kyc/status returns per-step status, attempts remaining and
 *   `currentStep` (the step to resume at).
 * - GET /salary-account returns `status` (not_issued, pending, active,
 *   failed, closed); account numbers are null until active; a required ID
 *   is signalled as `add_bvn_or_nin`.
 * - GET /setup/progress returns `setupChecklist` and `progress.percent`.
 *
 * Everything else (other field names, value spellings) is an assumption,
 * read tolerantly so a differently named field does not break the screen.
 * Nothing here ever turns an unknown value into "approved" or "active".
 */

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Unwraps a { data: ... } envelope if one is present. */
function unwrap(value: unknown): unknown {
  return isObject(value) && 'data' in value && (isObject(value.data) || Array.isArray(value.data)) ? value.data : value
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** First string found under any of the keys. */
function pickStr(source: Json | undefined, ...keys: string[]): string | null {
  if (!source) return null
  for (const key of keys) {
    const value = str(source[key])
    if (value) return value
  }
  return null
}

function key(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

// ---------------------------------------------------------------- countries

export function parseCountries(body: unknown): KycCountry[] {
  const data = unwrap(body)
  const list = Array.isArray(data) ? data : isObject(data) && Array.isArray(data.countries) ? data.countries : []
  return list.flatMap((item): KycCountry[] => {
    if (!isObject(item)) return []
    const code = pickStr(item, 'code', 'countryCode', 'iso2')
    if (!code) return []
    const methods = Array.isArray(item.methods) ? item.methods.filter((m): m is string => typeof m === 'string') : []
    return [
      {
        code: code.toUpperCase(),
        name: pickStr(item, 'name', 'countryName') ?? code,
        dialCode: pickStr(item, 'dialCode', 'phoneCode') ?? '',
        currency: pickStr(item, 'currency') ?? undefined,
        region: pickStr(item, 'region') ?? undefined,
        methods: methods.map((m) => m.toLowerCase()),
      },
    ]
  })
}

/** Whether a country uses the Nigerian BVN/NIN check rather than document upload. */
export function usesNigeriaIdentity(country: KycCountry | undefined): boolean {
  if (!country) return false
  if (country.methods.length) return country.methods.includes('bvn') || country.methods.includes('nin')
  return country.region === 'nigeria' || country.code === 'NG'
}

// --------------------------------------------------------------- KYC status

const STEP_ORDER: KycStepId[] = ['profile', 'identity', 'liveness']

function toStepId(value: unknown): KycStepId | 'done' | null {
  if (typeof value === 'number') {
    if (value >= 1 && value <= 3) return STEP_ORDER[value - 1]
    if (value > 3) return 'done'
    return null
  }
  const text = str(value)
  if (!text) return null
  const k = key(text)
  if (/^\d+$/.test(k)) return toStepId(Number(k))
  if (/(profile|basic|country|phone|personal)/.test(k)) return 'profile'
  if (/(identity|ident|bvn|nin|document|id_)/.test(k) || k === 'id') return 'identity'
  if (/(live|selfie|biometric|face)/.test(k)) return 'liveness'
  if (/(done|complete|finished|approved|none)/.test(k)) return 'done'
  return null
}

function toStepState(value: unknown): KycStepState | null {
  if (value === true) return 'complete'
  if (value === false) return 'open'
  if (isObject(value)) {
    if (value.completed === true || value.done === true || value.verified === true) return 'complete'
    return toStepState(value.status ?? value.state)
  }
  const text = str(value)
  if (!text) return null
  const k = key(text)
  if (/(approved|complete|verified|passed|success|done|submitted)/.test(k)) return 'complete'
  if (/(fail|reject|declin|mismatch)/.test(k)) return 'failed'
  // A plain "pending" on a step usually means "not done yet"; only review states count as in review.
  if (/(review|processing|manual)/.test(k)) return 'pending'
  return 'open'
}

/** Maps a backend status string to one of the PRD's KYC states, or null if unrecognised. */
export function toOverallStatus(value: unknown): KycOverallStatus | null {
  const text = str(value)
  if (!text) return null
  const k = key(text)
  if (/(re_?verif|reverif|expired|renew)/.test(k)) return 'reverification_required'
  if (/(action|resubmit|retry|requires_input|needs_)/.test(k)) return 'action_required'
  if (/(reject|declin|denied|fail)/.test(k)) return 'rejected'
  if (/(pending|review|manual|processing|submitted)/.test(k)) return 'pending_review'
  if (/^(approved|verified|completed|complete|passed|success)$/.test(k)) return 'approved'
  if (/(not_started|unverified|^none$|^new$|^unstarted$)/.test(k)) return 'not_started'
  if (/(in_progress|progress|started|incomplete|partial|ongoing)/.test(k)) return 'in_progress'
  return null
}

function readSteps(source: Json): Record<KycStepId, KycStepState> {
  const steps: Record<KycStepId, KycStepState> = { profile: 'open', identity: 'open', liveness: 'open' }
  const raw = source.steps
  const entries: Array<[unknown, unknown]> = Array.isArray(raw)
    ? raw.map((item) => (isObject(item) ? [item.key ?? item.step ?? item.id ?? item.name, item] : [null, null]))
    : isObject(raw)
      ? Object.entries(raw)
      : STEP_ORDER.map((id) => [id, source[id]])
  for (const [name, value] of entries) {
    const id = toStepId(name)
    const state = toStepState(value)
    if (id && id !== 'done' && state) steps[id] = state
  }
  return steps
}

function readAttempts(source: Json): number | null {
  const direct = num(source.attemptsRemaining) ?? num(source.attemptsLeft) ?? num(source.remainingAttempts)
  if (direct !== null) return direct
  const attempts = source.attempts
  if (isObject(attempts)) return num(attempts.remaining) ?? num(attempts.left)
  return null
}

export function parseKycStatus(body: unknown): KycStatus {
  const data = unwrap(body)
  const source: Json = isObject(data) ? (isObject(data.kyc) ? { ...data, ...data.kyc } : data) : {}
  const profile = isObject(source.profile) ? source.profile : undefined
  const steps = readSteps(source)

  let currentStep = toStepId(source.currentStep)
  if (!currentStep) {
    const firstOpen = STEP_ORDER.find((id) => steps[id] !== 'complete')
    currentStep = firstOpen ?? 'done'
  }
  // Steps before the current one are finished even if the API did not list them.
  {
    const end = currentStep === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(currentStep)
    for (const id of STEP_ORDER.slice(0, end)) {
      if (steps[id] === 'open') steps[id] = 'complete'
    }
  }

  const rawStatus = pickStr(source, 'status', 'kycStatus', 'overallStatus', 'state')
  let overall = toOverallStatus(rawStatus)
  if (!overall) {
    // No recognisable overall status: infer only "not started" or "in progress".
    // Approval is never inferred.
    const anyDone = STEP_ORDER.some((id) => steps[id] === 'complete')
    overall = anyDone || currentStep !== 'profile' ? 'in_progress' : 'not_started'
    if (currentStep === 'done') overall = 'pending_review'
  } else if (overall === 'pending_review' && currentStep !== 'done' && steps[currentStep] === 'open') {
    // A generic "pending" while a step still waits for the user means the
    // user has work to do, not that a reviewer has their submission.
    overall = 'in_progress'
  }

  return {
    overall,
    currentStep,
    steps,
    attemptsRemaining: readAttempts(source),
    countryCode: (pickStr(source, 'countryCode', 'country') ?? pickStr(profile, 'countryCode', 'country'))?.toUpperCase() ?? null,
    phoneNumber: pickStr(source, 'phoneNumber') ?? pickStr(profile, 'phoneNumber'),
    reason: pickStr(source, 'reason', 'rejectionReason', 'actionRequired', 'nextAction'),
    rawStatus,
  }
}

// ----------------------------------------------------------- salary account

const SALARY_STATUSES: SalaryAccountStatus[] = ['not_issued', 'pending', 'active', 'failed', 'closed']

function readFundingAccount(item: unknown, fallback?: Json): FundingAccount | null {
  if (!isObject(item)) return null
  const accountNumber = pickStr(item, 'accountNumber', 'number', 'nuban')
  if (!accountNumber) return null
  return {
    accountNumber,
    bankName: pickStr(item, 'bankName', 'bank') ?? pickStr(fallback, 'bankName', 'bank'),
    accountName: pickStr(item, 'accountName', 'name') ?? pickStr(fallback, 'accountName'),
  }
}

/** True if the text `add_bvn_or_nin` appears as any top-level value (or in a list of actions). */
function mentionsAddIdentity(source: Json): boolean {
  return Object.values(source).some((value) => {
    if (typeof value === 'string') return key(value) === 'add_bvn_or_nin'
    if (Array.isArray(value)) return value.some((v) => typeof v === 'string' && key(v) === 'add_bvn_or_nin')
    return false
  })
}

export function parseSalaryAccount(body: unknown): SalaryAccount {
  const data = unwrap(body)
  const source: Json = isObject(data) ? (isObject(data.salaryAccount) ? { ...data, ...data.salaryAccount } : data) : {}
  const rawStatus = pickStr(source, 'status')
  const statusKey = rawStatus ? key(rawStatus) : ''
  const status = SALARY_STATUSES.find((s) => s === statusKey) ?? 'unknown'

  const accounts: FundingAccount[] = []
  // Account details are shown only when the backend says the account is active.
  if (status === 'active') {
    const lists = [source.fundingAccounts, source.accounts, source.virtualAccounts, source.accountNumbers]
    for (const list of lists) {
      if (!Array.isArray(list)) continue
      for (const item of list) {
        const account = typeof item === 'string' ? { accountNumber: item, bankName: pickStr(source, 'bankName'), accountName: pickStr(source, 'accountName') } : readFundingAccount(item, source)
        if (account) accounts.push(account)
      }
    }
    const single = readFundingAccount(source)
    if (single && !accounts.some((a) => a.accountNumber === single.accountNumber)) accounts.unshift(single)
  }

  return {
    status,
    rawStatus,
    accounts,
    balance: readBalance(source.balance) ?? readBalance(source.availableBalance),
    needsIdentity: mentionsAddIdentity(source),
    reason: pickStr(source, 'reason', 'failureReason', 'message'),
  }
}

/** A kobo amount given as a number, a numeric string or { available | amount }. */
function readBalance(value: unknown): number | null {
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value)
  if (isObject(value)) return num(value.available) ?? num(value.amount) ?? num(value.ledger)
  return num(value)
}

// ----------------------------------------------------------- setup progress

export function parseSetupProgress(body: unknown): SetupProgress {
  const data = unwrap(body)
  const source: Json = isObject(data) ? data : {}
  const progress = isObject(source.progress) ? source.progress : undefined
  const percent = num(progress?.percent) ?? num(source.percent)

  const rawList = source.setupChecklist
  const items: Array<[string, unknown]> = Array.isArray(rawList)
    ? rawList.map((item, index) => [isObject(item) ? (pickStr(item, 'key', 'id', 'step') ?? String(index)) : String(index), item])
    : isObject(rawList)
      ? Object.entries(rawList)
      : []

  const checklist: SetupChecklistItem[] = items.flatMap(([itemKey, value]) => {
    const label = isObject(value) ? pickStr(value, 'label', 'title', 'name') : null
    const done = toStepState(value) === 'complete'
    return [{ key: itemKey, label: label ?? humanise(itemKey), done }]
  })

  return { percent: percent === null ? null : Math.max(0, Math.min(100, Math.round(percent))), checklist }
}

function humanise(value: string): string {
  const words = value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
