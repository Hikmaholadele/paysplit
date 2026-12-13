import { useId, useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Section } from '../../../components/ui/Card'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { Alert } from '../../../components/ui/States'
import { tokenStorage } from '../../../utils/tokenStorage'
import { authApi } from '../../auth/api'
import { useAuth } from '../../auth/authContext'
import { PasswordRequirements } from '../../auth/components/PasswordRequirements'
import { validateConfirmPassword, validateNewPassword } from '../../auth/validation'
import { changePasswordError } from '../messages'

type Errors = Partial<Record<'current' | 'next' | 'confirm', string>>

/**
 * POST /auth/password/change. Passwords live only in this component's
 * state: they are never logged, put in a URL or written to storage, and
 * the fields are cleared after success. The API signs out other sessions
 * and returns a fresh token for this device, which replaces the old one.
 */
export function ChangePasswordForm() {
  const { refresh } = useAuth()
  const requirementsId = useId()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setNotice(undefined)
    setFormError(undefined)
    const found: Errors = {
      current: current ? undefined : 'Enter your current password.',
      next: validateNewPassword(next) ?? (next && next === current ? 'Your new password must be different from your current password.' : undefined),
      confirm: validateConfirmPassword(next, confirm),
    }
    setErrors(found)
    if (Object.values(found).some(Boolean)) return

    setSaving(true)
    try {
      const token = await authApi.changePassword({ currentPassword: current, newPassword: next, confirmPassword: confirm })
      tokenStorage.replace(token)
      setCurrent('')
      setNext('')
      setConfirm('')
      setNotice('Your password has been changed. You have been signed out on your other devices.')
    } catch (caught) {
      const error = ensureApiError(caught)
      const message = changePasswordError(error)
      if (error.code === 'INVALID_CURRENT_PASSWORD' || (error.status === 401 && !error.code)) {
        setErrors({ current: message })
      } else if (error.status === 401) {
        // Another 401 may mean the session itself ended: re-check it, which
        // signs the user out if the token is no longer valid.
        setFormError(message)
        refresh().catch(() => undefined)
      } else if (error.code === 'PASSWORD_UNCHANGED' || error.status === 409) {
        setErrors({ next: message })
      } else {
        setFormError(message)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section title="Change password" description="Changing your password signs you out on your other devices.">
      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-5">
        <PasswordInput
          label="Current password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          error={errors.current}
          autoComplete="current-password"
        />
        <div className="flex flex-col gap-3">
          <PasswordInput
            label="New password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            error={errors.next}
            autoComplete="new-password"
            aria-describedby={requirementsId}
          />
          <PasswordRequirements password={next} id={requirementsId} />
        </div>
        <PasswordInput
          label="Confirm new password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
          autoComplete="new-password"
        />

        {formError && <Alert tone="error">{formError}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}

        <div>
          <Button type="submit" loading={saving}>
            Change password
          </Button>
        </div>
      </form>
    </Section>
  )
}
