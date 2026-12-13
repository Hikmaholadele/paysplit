import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { Alert } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authApi } from '../api'
import { useAuth } from '../authContext'
import { AuthCard } from '../components/AuthCard'
import { PasswordRequirements } from '../components/PasswordRequirements'
import { authErrorMessage, toAuthError } from '../messages'
import { pendingSetup } from '../pendingSetup'
import { validateConfirmPassword, validateNewPassword } from '../validation'

export function SetPasswordPage() {
  useDocumentTitle('Create your password')
  const navigate = useNavigate()
  const { startSession } = useAuth()
  const [pending] = useState(() => pendingSetup.get())

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<{ message: string; status: number }>()
  const [submitting, setSubmitting] = useState(false)

  if (!pending) {
    return (
      <AuthCard title="Create your password" subtitle="Your email verification is no longer available on this page.">
        <Alert tone="warning" title="For your security, verification only lasts a short time and is not kept after a page refresh.">
          Sign in with your email to receive a new code and finish setting up your account.
        </Alert>
        <Link to="/login" className="mt-5 block text-center text-sm font-medium text-primary hover:underline">
          Go to sign in
        </Link>
      </AuthCard>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = { password: validateNewPassword(password), confirm: validateConfirmPassword(password, confirm) }
    setErrors(nextErrors)
    setFormError(undefined)
    if (nextErrors.password || nextErrors.confirm || !pending) return

    setSubmitting(true)
    try {
      const session = await authApi.setPassword({ password, confirmPassword: confirm }, pending.setupToken)
      pendingSetup.clear()
      // A new signup is signed in for this browser session only.
      await startSession(session, false)
      navigate('/welcome', { replace: true })
    } catch (error) {
      const apiError = toAuthError(error)
      setFormError({ message: authErrorMessage(apiError, 'setPassword'), status: apiError.status })
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Create your password" subtitle={<>Set a password for <strong className="font-medium text-ink">{pending.email}</strong>.</>}>
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <Alert
            tone="error"
            title={formError.message}
            action={
              formError.status === 401 ? (
                <Link
                  to="/verify-email"
                  state={{ email: pending.email, reason: 'expired' }}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Get a new code
                </Link>
              ) : formError.status === 409 ? (
                <Link to="/login" state={{ email: pending.email }} className="text-sm font-medium text-primary hover:underline">
                  Sign in
                </Link>
              ) : undefined
            }
          />
        )}
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          placeholder="Create a password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          aria-describedby="password-rules"
          required
        />
        <PasswordRequirements password={password} id="password-rules" />
        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          required
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Create password
        </Button>
      </form>
    </AuthCard>
  )
}
