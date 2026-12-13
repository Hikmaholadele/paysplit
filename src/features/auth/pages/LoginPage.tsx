import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authApi } from '../api'
import { useAuth } from '../authContext'
import { AuthCard } from '../components/AuthCard'
import { authErrorMessage, toAuthError } from '../messages'
import { postLoginPath } from '../onboarding'
import { normaliseEmail, validateEmail } from '../validation'

interface LoginState {
  from?: string
  notice?: 'expired' | 'reset' | 'signedOut'
  email?: string
}

const notices = {
  expired: { tone: 'warning', text: 'Your session has expired. Please sign in again.' },
  reset: { tone: 'success', text: 'Your password has been reset. Sign in with your new password.' },
  signedOut: { tone: 'info', text: 'You have been signed out.' },
} as const

export function LoginPage() {
  useDocumentTitle('Sign in')
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as LoginState
  const { startSession, signOutReason } = useAuth()

  const [email, setEmail] = useState(state.email ?? '')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = { email: validateEmail(email), password: password ? undefined : 'Enter your password.' }
    setErrors(nextErrors)
    setFormError(undefined)
    if (nextErrors.email || nextErrors.password) return

    setSubmitting(true)
    const cleanEmail = normaliseEmail(email)
    try {
      const session = await authApi.login({ email: cleanEmail, password, rememberMe })
      const onboarding = await startSession(session, rememberMe)
      navigate(state.from ?? postLoginPath(onboarding), { replace: true })
    } catch (error) {
      const apiError = toAuthError(error)
      if (apiError.code === 'ACCOUNT_SETUP_INCOMPLETE') {
        // The backend has emailed a new code; finish signup from there.
        navigate('/verify-email', { state: { email: cleanEmail, reason: 'setup-incomplete' } })
        return
      }
      setFormError(authErrorMessage(apiError, 'login'))
      setSubmitting(false)
    }
  }

  const noticeKey = state.notice ?? signOutReason
  const notice = noticeKey ? notices[noticeKey] : undefined

  return (
    <AuthCard
      title="Welcome back!"
      subtitle="Please enter your details to sign in to your account."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {notice && <Alert tone={notice.tone} title={notice.text} />}
        {formError && <Alert tone="error" title={formError} />}
        <TextInput
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          required
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox label="Remember for 30 days" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
          <Link to="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  )
}
