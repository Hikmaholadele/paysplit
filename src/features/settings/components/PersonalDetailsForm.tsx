import { Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Section } from '../../../components/ui/Card'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { profileApi } from '../api'
import { personalDetailsError } from '../messages'
import type { Profile, UpdatePersonalDetailsRequest } from '../types'
import { normalisePhone, validatePersonName, validatePhone } from '../validation'

interface Props {
  profile: Profile
  /** Names cannot be changed once KYC is approved. */
  namesLocked: boolean
  /** Called after the API confirms the change, so the page and shell can refresh. */
  onSaved: () => Promise<void> | void
}

type Errors = Partial<Record<'firstName' | 'lastName' | 'phoneNumber', string>>

/** First name, last name and phone number (PATCH /users/me). Email is read-only. */
export function PersonalDetailsForm({ profile, namesLocked, onSaved }: Props) {
  const [firstName, setFirstName] = useState(profile.firstName ?? '')
  const [lastName, setLastName] = useState(profile.lastName ?? '')
  const [phone, setPhone] = useState(profile.phoneNumber ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [saving, setSaving] = useState(false)

  function changes(): UpdatePersonalDetailsRequest {
    const body: UpdatePersonalDetailsRequest = {}
    if (!namesLocked && firstName.trim() !== (profile.firstName ?? '')) body.firstName = firstName.trim()
    if (!namesLocked && lastName.trim() !== (profile.lastName ?? '')) body.lastName = lastName.trim()
    if (phone.trim() && normalisePhone(phone) !== normalisePhone(profile.phoneNumber ?? '')) body.phoneNumber = normalisePhone(phone)
    return body
  }
  const dirty = Object.keys(changes()).length > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    setNotice(undefined)
    setFormError(undefined)
    const next: Errors = {
      firstName: namesLocked ? undefined : validatePersonName(firstName, 'first name'),
      lastName: namesLocked ? undefined : validatePersonName(lastName, 'last name'),
      phoneNumber: phone.trim() || profile.phoneNumber ? validatePhone(phone) : undefined,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    const body = changes()
    if (Object.keys(body).length === 0) return

    setSaving(true)
    try {
      await profileApi.update(body)
      await onSaved()
      setNotice('Your personal details have been saved.')
    } catch (caught) {
      const error = ensureApiError(caught)
      const message = personalDetailsError(error)
      if (error.code === 'INVALID_PHONE') setErrors({ phoneNumber: message })
      else setFormError(message)
    } finally {
      setSaving(false)
    }
  }

  const lockedHint = (
    <span className="inline-flex items-center gap-1.5">
      <Lock className="size-3.5" aria-hidden="true" /> Locked after identity verification
    </span>
  )

  return (
    <Section title="Personal information" description="Your name must match your identity documents.">
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {namesLocked && (
          <Alert tone="info" title="Your name is locked">
            Your identity has been verified, so your first and last name can no longer be changed here.
          </Alert>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextInput
            label="First name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            readOnly={namesLocked}
            aria-readonly={namesLocked || undefined}
            className={namesLocked ? 'bg-subtle text-muted' : undefined}
            hint={namesLocked ? lockedHint : undefined}
            error={errors.firstName}
            autoComplete="given-name"
            maxLength={100}
          />
          <TextInput
            label="Last name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            readOnly={namesLocked}
            aria-readonly={namesLocked || undefined}
            className={namesLocked ? 'bg-subtle text-muted' : undefined}
            hint={namesLocked ? lockedHint : undefined}
            error={errors.lastName}
            autoComplete="family-name"
            maxLength={100}
          />
          <TextInput
            label="Email address"
            value={profile.email ?? ''}
            readOnly
            aria-readonly
            className="bg-subtle text-muted"
            hint="Your sign-in email cannot be changed here."
            type="email"
          />
          <TextInput
            label="Phone number"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={errors.phoneNumber}
            hint="International format, like +234 803 123 4567, or local format for your verification country."
            type="tel"
            inputMode="tel"
            autoComplete="tel"
          />
        </div>

        {formError && <Alert tone="error">{formError}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}

        <div className="flex justify-end">
          <Button type="submit" loading={saving} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </form>
    </Section>
  )
}
