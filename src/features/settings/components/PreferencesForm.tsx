import { useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { cn } from '../../../utils/cn'
import { preferencesApi } from '../api'
import { preferencesError } from '../messages'
import { applyPreferenceChanges, preferenceChanges } from '../normalise'
import { PREFERENCE_CATEGORIES, PREFERENCE_CHANNELS, type NotificationPreferences, type PreferenceCategory, type PreferenceChannel } from '../types'

interface Props {
  saved: NotificationPreferences
  /** Called with the toggles the API confirmed. */
  onSaved: (preferences: NotificationPreferences) => void
}

/**
 * Toggle grid: four categories by three channels. Changes stay as a draft
 * ("Unsaved changes") until the API confirms the save; only the toggles
 * that changed are sent (the PUT is partial).
 */
export function PreferencesForm({ saved, onSaved }: Props) {
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()

  const changes = preferenceChanges(saved, draft)
  const changedCount = Object.values(changes).reduce((sum, channel) => sum + Object.keys(channel ?? {}).length, 0)

  function toggle(channel: PreferenceChannel, category: PreferenceCategory, value: boolean) {
    setNotice(undefined)
    setDraft((current) => ({ ...current, [channel]: { ...current[channel], [category]: value } }))
  }

  async function save() {
    setSaving(true)
    setError(undefined)
    setNotice(undefined)
    try {
      const confirmed = await preferencesApi.update(changes)
      // Prefer the toggles the server returned; otherwise apply what it accepted.
      const next = confirmed ?? applyPreferenceChanges(saved, changes)
      onSaved(next)
      setDraft(next)
      setNotice('Your notification preferences have been saved.')
    } catch (caught) {
      setError(preferencesError(ensureApiError(caught)))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] text-sm">
          <caption className="sr-only">Notification preferences by type and channel</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-3 pr-3 text-left font-medium text-muted">
                Notification
              </th>
              {PREFERENCE_CHANNELS.map((channel) => (
                <th key={channel.key} scope="col" className="px-2 py-3 text-center font-medium text-ink">
                  {channel.label}
                  {!channel.delivered && (
                    <span className="block text-xs font-normal text-subtle-ink">Not sent yet</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PREFERENCE_CATEGORIES.map((category) => (
              <tr key={category.key} className="border-b border-border last:border-0">
                <th scope="row" className="py-3 pr-3 text-left font-normal text-ink">
                  {category.label}
                </th>
                {PREFERENCE_CHANNELS.map((channel) => {
                  const value = draft[channel.key][category.key]
                  const changed = value !== saved[channel.key][category.key]
                  return (
                    <td key={channel.key} className="px-2 py-2 text-center">
                      {value === null ? (
                        <span className="text-xs text-subtle-ink">
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">{`${channel.label}, ${category.label}: not available`}</span>
                        </span>
                      ) : (
                        <label className={cn('relative inline-flex h-7 w-12 cursor-pointer items-center rounded-full p-0.5 transition-colors', value ? 'bg-primary' : 'bg-gray-600', changed && 'ring-2 ring-warning ring-offset-2', 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary')}>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={value}
                            disabled={saving}
                            onChange={(event) => toggle(channel.key, category.key, event.target.checked)}
                            aria-label={`${channel.label}: ${category.label}`}
                            className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full opacity-0"
                          />
                          <span aria-hidden="true" className={cn('pointer-events-none size-6 rounded-full bg-white shadow transition-transform', value && 'translate-x-5')} />
                        </label>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-sm text-muted" aria-live="polite">
          {changedCount > 0 ? `${changedCount} unsaved ${changedCount === 1 ? 'change' : 'changes'}` : ''}
        </p>
        <Button variant="secondary" onClick={() => setDraft(saved)} disabled={changedCount === 0 || saving}>
          Discard changes
        </Button>
        <Button onClick={save} loading={saving} disabled={changedCount === 0}>
          Save preferences
        </Button>
      </div>
    </div>
  )
}
