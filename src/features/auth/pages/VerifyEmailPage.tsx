import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authApi } from '../api'
import { AuthCard } from '../components/AuthCard'
import { CodeInput } from '../components/CodeInput'
import { ResendCode } from '../components/ResendCode'
import { authErrorMessage, toAuthError } from '../messages'
import { pendingSetup } from '../pendingSetup'
import { validateCode } from '../validation'

interface VerifyState {
  email?: string
  reason?: 'signup' | 'setup-incomplete' | 'expired'
}

export function VerifyEmailPage() {
  useDocumentTitle('Verify your email')
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as VerifyState
  const email = state.email

  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  if (!email) {
    return (
      <AuthCard title="Verify your email" subtitle="We need to know which account to verify.">
        <div className="space-y-3 text-center text-sm text-muted">
          <p>Start again by creating an account, or sign in to receive a new verification code.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/signup" className="flex-1 font-medium text-primary hover:underline">
              Create an account
            </Link>
            <Link to="/login" className="flex-1 font-medium text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </AuthCard>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const codeError = validateCode(code)
    setError(codeError)
    setNotice(undefined)
    if (codeError || !email) return

    setSubmitting(true)
    try {
      const { setupToken } = await authApi.verifyEmail({ email, code })
      pendingSetup.set(email, setupToken)
      navigate('/set-password', { replace: true })
    } catch (err) {
      setError(authErrorMessage(toAuthError(err), 'verify'))
      setCode('')
      setSubmitting(false)
    }
  }

  const intro =
    state.reason === 'setup-incomplete'
      ? 'Your account setup is not finished. We sent a new code to'
      : state.reason === 'expired'
        ? 'Your verification expired. Request a new code for'
        : 'We sent a 6-digit verification code to'

  return (
    <AuthCard
      title="Please check your email"
      subtitle={
        <>
          {intro} <strong className="font-medium text-ink">{email}</strong>.
        </>
      }
      footer={
        <>
          Wrong email?{' '}
          <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
            Start again
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {notice && <Alert tone="success" title={notice} />}
        <CodeInput value={code} onChange={setCode} error={error} disabled={submitting} autoFocus />
        <ResendCode
          onResend={async () => (await authApi.resendCode(email)).resendAvailableInSeconds}
          onSent={() => {
            setError(undefined)
            setNotice('Check your inbox for the latest code.')
          }}
          onError={(err) => setError(authErrorMessage(toAuthError(err), 'generic'))}
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Verify email
        </Button>
      </form>
    </AuthCard>
  )
}
