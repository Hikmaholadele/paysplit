import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authApi } from '../api'
import { AuthCard } from '../components/AuthCard'
import { CodeInput } from '../components/CodeInput'
import { authErrorMessage, toAuthError } from '../messages'
import { normaliseEmail, validateCode, validateConfirmPassword, validateEmail, validateNewPassword } from '../validation'
import { PasswordRequirements } from '../components/PasswordRequirements'

type Step = 'email' | 'code' | 'password'

const backToLogin = (
  <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
    Back to sign in
  </Link>
)

/**
 * Three steps on one page so the email stays in memory only:
 * 1. request a reset code, 2. verify it, 3. choose a new password.
 */
export function ForgotPasswordPage() {
  useDocumentTitle('Reset your password')
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldError, setFieldError] = useState<{ email?: string; code?: string; password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  async function run(action: () => Promise<void>, context: Parameters<typeof authErrorMessage>[1]) {
    setFormError(undefined)
    setSubmitting(true)
    try {
      await action()
    } catch (error) {
      setFormError(authErrorMessage(toAuthError(error), context))
    } finally {
      setSubmitting(false)
    }
  }

  function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const emailError = validateEmail(email)
    setFieldError({ email: emailError })
    if (emailError) return
    void run(async () => {
      await authApi.forgotPassword(normaliseEmail(email))
      setCode('')
      setNotice('If an account exists for this email, we have sent a reset code to it.')
      setStep('code')
    }, 'generic')
  }

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const codeError = validateCode(code)
    setFieldError({ code: codeError })
    if (codeError) return
    void run(async () => {
      try {
        await authApi.verifyResetCode({ email: normaliseEmail(email), code })
      } catch (error) {
        setCode('')
        throw error
      }
      setNotice(undefined)
      setStep('password')
    }, 'resetCode')
  }

  function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = { password: validateNewPassword(password), confirm: validateConfirmPassword(password, confirm) }
    setFieldError(errors)
    if (errors.password || errors.confirm) return
    void run(async () => {
      try {
        await authApi.resetPassword({ email: normaliseEmail(email), newPassword: password })
      } catch (error) {
        if (toAuthError(error).status === 401) {
          // The verified code expired: start the flow again.
          setStep('email')
          setPassword('')
          setConfirm('')
        }
        throw error
      }
      navigate('/login', { replace: true, state: { notice: 'reset', email: normaliseEmail(email) } })
    }, 'reset')
  }

  return (
    <AuthCard
      title={step === 'password' ? 'Set a new password' : 'Reset your password'}
      subtitle={
        step === 'email'
          ? 'Enter the email for your account and we will send you a reset code.'
          : step === 'code'
            ? <>Enter the 6-digit code sent to <strong className="font-medium text-ink">{normaliseEmail(email)}</strong>.</>
            : 'Choose a new password for your account.'
      }
      footer={backToLogin}
    >
      <div className="space-y-5">
        {notice && <Alert tone="success" title={notice} />}
        {formError && <Alert tone="error" title={formError} />}

        {step === 'email' && (
          <form noValidate onSubmit={sendCode} className="space-y-5">
            <TextInput
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldError.email}
              required
            />
            <Button type="submit" size="lg" fullWidth loading={submitting}>
              Send reset code
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form noValidate onSubmit={verifyCode} className="space-y-5">
            <CodeInput value={code} onChange={setCode} error={fieldError.code} disabled={submitting} label="Reset code" autoFocus />
            <p className="text-sm text-muted">
              Didn&apos;t get a code?{' '}
              <Button variant="link" className="h-auto p-0 font-medium" disabled={submitting} onClick={() => sendCode()}>
                Send a new code
              </Button>
            </p>
            <Button type="submit" size="lg" fullWidth loading={submitting}>
              Verify code
            </Button>
          </form>
        )}

        {step === 'password' && (
          <form noValidate onSubmit={resetPassword} className="space-y-5">
            <PasswordInput
              label="New password"
              autoComplete="new-password"
              placeholder="Create a new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldError.password}
              aria-describedby="reset-password-rules"
              required
            />
            <PasswordRequirements password={password} id="reset-password-rules" />
            <PasswordInput
              label="Confirm new password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={fieldError.confirm}
              required
            />
            <Button type="submit" size="lg" fullWidth loading={submitting}>
              Reset password
            </Button>
          </form>
        )}
      </div>
    </AuthCard>
  )
}
