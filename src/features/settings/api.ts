import type { AxiosProgressEvent } from 'axios'
import { apiClient } from '../../api/client'
import { parseImageUrl, parsePreferences, parseProfile } from './normalise'
import type { NotificationPreferences, PreferencesUpdate, Profile, UpdatePersonalDetailsRequest, UpsertIncomeRequest } from './types'

export const profileApi = {
  /** GET /users/me/profile. */
  async get(): Promise<Profile> {
    const { data } = await apiClient.get<unknown>('/users/me/profile')
    return parseProfile(data)
  },

  /** PATCH /users/me. Names are locked once KYC is approved (409 NAME_LOCKED). */
  async update(body: UpdatePersonalDetailsRequest): Promise<void> {
    await apiClient.patch('/users/me', body)
  },

  /**
   * PUT /users/me/profile-image, multipart field `image` (PNG, JPG or WebP,
   * max 5 MB). Returns the new image URL when the response includes it.
   */
  async uploadImage(file: File, onProgress?: (percent: number) => void): Promise<string | null> {
    const form = new FormData()
    form.append('image', file)
    const { data } = await apiClient.put<unknown>('/users/me/profile-image', form, {
      timeout: 120_000,
      onUploadProgress: onProgress
        ? (event: AxiosProgressEvent) => {
            if (event.total) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)))
          }
        : undefined,
    })
    return parseImageUrl(data)
  },

  /** DELETE /users/me/profile-image. */
  async removeImage(): Promise<void> {
    await apiClient.delete('/users/me/profile-image')
  },
}

export const preferencesApi = {
  /** GET /users/me/notification-preferences. */
  async get(): Promise<NotificationPreferences | null> {
    const { data } = await apiClient.get<unknown>('/users/me/notification-preferences')
    return parsePreferences(data)
  },

  /** PUT /users/me/notification-preferences (partial). Returns the saved toggles if the response has them. */
  async update(changes: PreferencesUpdate): Promise<NotificationPreferences | null> {
    const { data } = await apiClient.put<unknown>('/users/me/notification-preferences', changes)
    return parsePreferences(data)
  },
}

export const incomeApi = {
  /**
   * PUT /setup/income: "Step 1 — save employer, monthly salary and payday",
   * "also used by Profile & Settings → Salary Income Source".
   * Returns { income, onboarding }; the page re-reads GET /setup/income after.
   */
  async save(body: UpsertIncomeRequest): Promise<void> {
    await apiClient.put('/setup/income', body)
  },
}
