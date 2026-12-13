/**
 * Onboarding and KYC types.
 *
 * Swagger documents request bodies but no response schemas for these
 * endpoints. Confirmed against the live API: GET /kyc/countries (a bare
 * array of { code, name, dialCode, currency, region, methods }). Every other
 * response shape is read defensively in normalise.ts and listed there.
 */

/** Two-letter country codes accepted by PUT /kyc/profile (Swagger enum). */
export type CountryCode = 'NG' | 'GH' | 'KE' | 'ZA' | 'GB' | 'US' | (string & {})

export type NigeriaIdMethod = 'bvn' | 'nin'
export type InternationalDocumentType = 'passport' | 'drivers_license'

/** One entry of GET /kyc/countries (shape confirmed against the live API). */
export interface KycCountry {
  code: CountryCode
  name: string
  dialCode: string
  currency?: string
  /** "nigeria" or "international". */
  region?: string
  /** Allowed identity methods, e.g. ["bvn", "nin"] or ["passport", "drivers_license"]. */
  methods: string[]
}

/** The three KYC steps shown in the stepper. */
export type KycStepId = 'profile' | 'identity' | 'liveness'

/** Overall KYC states the app shows (PRD FR-05). */
export type KycOverallStatus =
  | 'not_started'
  | 'in_progress'
  | 'pending_review'
  | 'action_required'
  | 'approved'
  | 'rejected'
  | 'reverification_required'

export type KycStepState = 'complete' | 'failed' | 'pending' | 'open'

export interface KycStatus {
  overall: KycOverallStatus
  /** The step to resume at, or "done" when every step is finished. */
  currentStep: KycStepId | 'done'
  steps: Record<KycStepId, KycStepState>
  attemptsRemaining: number | null
  /** Country saved with the profile, when the API returns it. */
  countryCode: string | null
  phoneNumber: string | null
  /** A reason or next-step message from the backend, when given. */
  reason: string | null
  /** The status string as the backend sent it, for display when unknown. */
  rawStatus: string | null
}

export interface UpdateProfileRequest {
  countryCode: string
  phoneNumber: string
}

export interface NigeriaIdentityRequest {
  method: NigeriaIdMethod
  idNumber: string
}

/** GET /salary-account status values (Swagger). */
export type SalaryAccountStatus = 'not_issued' | 'pending' | 'active' | 'failed' | 'closed'

export interface FundingAccount {
  accountNumber: string
  bankName: string | null
  accountName: string | null
}

export interface SalaryAccount {
  status: SalaryAccountStatus | 'unknown'
  rawStatus: string | null
  /** Only filled when status is active: account numbers are null until then. */
  accounts: FundingAccount[]
  /** Balance in kobo, when returned. */
  balance: number | null
  /** True when the backend asks for a BVN or NIN (`add_bvn_or_nin`). */
  needsIdentity: boolean
  reason: string | null
}

export interface SetupChecklistItem {
  key: string
  label: string
  done: boolean
}

export interface SetupProgress {
  percent: number | null
  checklist: SetupChecklistItem[]
}

/** Upload progress callback, 0 to 100. */
export type ProgressHandler = (percent: number) => void
