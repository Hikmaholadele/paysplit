/**
 * Settings types. GET /users/me/profile has no documented schema; its
 * Swagger summary lists "user, account ID, member since, tier, account
 * details, income, notification preferences". Only fields the app can
 * read with confidence are named; anything missing is null.
 */
export interface Profile {
  firstName: string | null
  lastName: string | null
  email: string | null
  phoneNumber: string | null
  profileImageUrl: string | null
  accountId: string | null
  memberSince: string | null
  tier: string | null
  /** true / false when the profile says whether names are locked, else null. */
  namesLocked: boolean | null
  /** KYC status string when the profile includes one. */
  kycStatus: string | null
}

/** PATCH /users/me (UpdatePersonalDetailsDto). Send only changed fields. */
export interface UpdatePersonalDetailsRequest {
  firstName?: string
  lastName?: string
  phoneNumber?: string
}

/** ChannelPreferencesDto: the four categories, per channel. */
export const PREFERENCE_CATEGORIES = [
  { key: 'salaryReceived', label: 'Salary received' },
  { key: 'splitCompleted', label: 'Split completed' },
  { key: 'transferUpdates', label: 'Transfer updates' },
  { key: 'accountUpdates', label: 'Account updates' },
] as const

export type PreferenceCategory = (typeof PREFERENCE_CATEGORIES)[number]['key']

/** Swagger: only email is delivered today; push and SMS are stored for later. */
export const PREFERENCE_CHANNELS = [
  { key: 'email', label: 'Email', delivered: true },
  { key: 'push', label: 'Push', delivered: false },
  { key: 'sms', label: 'SMS', delivered: false },
] as const

export type PreferenceChannel = (typeof PREFERENCE_CHANNELS)[number]['key']

/** A toggle the API did not return reads as null (shown as unavailable). */
export type NotificationPreferences = Record<PreferenceChannel, Record<PreferenceCategory, boolean | null>>

/** PUT body: partial per channel and per category. */
export type PreferencesUpdate = Partial<Record<PreferenceChannel, Partial<Record<PreferenceCategory, boolean>>>>

/** PUT /setup/income (UpsertIncomeDto). monthlyAmount is in kobo. */
export interface UpsertIncomeRequest {
  employerName: string
  monthlyAmount: number
  paydayDay: number
}
