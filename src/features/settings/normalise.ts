import { at, isObject, pickString, unwrapData } from '../../utils/json'
import {
  PREFERENCE_CATEGORIES,
  PREFERENCE_CHANNELS,
  type NotificationPreferences,
  type PreferencesUpdate,
  type Profile,
} from './types'

function pickBoolean(source: unknown, paths: string[]): boolean | null {
  for (const path of paths) {
    const value = at(source, path)
    if (typeof value === 'boolean') return value
  }
  return null
}

/** Only http(s) URLs are used as image sources. */
export function safeImageUrl(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/** Reads GET /users/me/profile without assuming one envelope. */
export function parseProfile(body: unknown): Profile {
  const root = unwrapData(body)
  const user = isObject(root) && isObject(root.user) ? root.user : root
  const both = (paths: string[]) => pickString(user, paths) ?? pickString(root, paths)

  const canEditName = pickBoolean(user, ['canEditName', 'canEditNames']) ?? pickBoolean(root, ['canEditName', 'canEditNames'])
  const locked =
    pickBoolean(user, ['nameLocked', 'namesLocked', 'isNameLocked']) ??
    pickBoolean(root, ['nameLocked', 'namesLocked', 'isNameLocked']) ??
    (canEditName === null ? null : !canEditName)

  return {
    firstName: pickString(user, ['firstName']),
    lastName: pickString(user, ['lastName']),
    email: pickString(user, ['email']),
    phoneNumber: both(['phoneNumber', 'phone']),
    profileImageUrl: safeImageUrl(both(['profileImageUrl', 'profileImage', 'avatarUrl'])),
    accountId: pickString(root, ['accountId', 'account.id', 'accountDetails.accountId']) ?? pickString(user, ['accountId']),
    memberSince: pickString(root, ['memberSince']) ?? pickString(user, ['memberSince', 'createdAt']),
    tier: pickString(root, ['tier', 'tier.name']) ?? pickString(user, ['tier']),
    namesLocked: locked,
    kycStatus: pickString(root, ['kycStatus', 'kyc.status']) ?? pickString(user, ['kycStatus']),
  }
}

/** Reads the image URL from PUT /users/me/profile-image ("returns profileImageUrl"). */
export function parseImageUrl(body: unknown): string | null {
  const root = unwrapData(body)
  return safeImageUrl(pickString(root, ['profileImageUrl', 'user.profileImageUrl', 'url']))
}

/**
 * Reads the push / sms / email toggles. Accepts the object itself or one
 * wrapped in `notificationPreferences` / `preferences`. Missing toggles are null.
 */
export function parsePreferences(body: unknown): NotificationPreferences | null {
  const root = unwrapData(body)
  const source = [at(root, 'notificationPreferences'), at(root, 'preferences'), root].find(
    (candidate) => isObject(candidate) && PREFERENCE_CHANNELS.some((c) => isObject(candidate[c.key])),
  )
  if (!isObject(source)) return null
  const result = {} as NotificationPreferences
  for (const channel of PREFERENCE_CHANNELS) {
    const values = source[channel.key]
    result[channel.key] = {} as NotificationPreferences[typeof channel.key]
    for (const category of PREFERENCE_CATEGORIES) {
      const value = isObject(values) ? values[category.key] : undefined
      result[channel.key][category.key] = typeof value === 'boolean' ? value : null
    }
  }
  return result
}

/** The toggles that differ between saved and draft, as a partial PUT body. */
export function preferenceChanges(saved: NotificationPreferences, draft: NotificationPreferences): PreferencesUpdate {
  const changes: PreferencesUpdate = {}
  for (const channel of PREFERENCE_CHANNELS) {
    for (const category of PREFERENCE_CATEGORIES) {
      const next = draft[channel.key][category.key]
      if (next !== null && next !== saved[channel.key][category.key]) {
        changes[channel.key] = { ...changes[channel.key], [category.key]: next }
      }
    }
  }
  return changes
}

/** Applies a confirmed partial update to the saved toggles. */
export function applyPreferenceChanges(saved: NotificationPreferences, changes: PreferencesUpdate): NotificationPreferences {
  const next = structuredClone(saved)
  for (const channel of PREFERENCE_CHANNELS) {
    for (const category of PREFERENCE_CATEGORIES) {
      const value = changes[channel.key]?.[category.key]
      if (typeof value === 'boolean') next[channel.key][category.key] = value
    }
  }
  return next
}
