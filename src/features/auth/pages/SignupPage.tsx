import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authApi } from '../api'
import { AuthCard } from '../components/AuthCard'
import { authErrorMessage, toAuthError } from '../messages'
import { normaliseEmail, validateEmail, validateName } from '../validation'

type Errors = Partial<Record<'firstName' | 'lastName' | 'email', string>>

export function SignupPage() {
  useDocumentTitle('Create an account')
  const navigate = useNavigate()
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<{ message: string; exists: boolean }>()
  const [submitting, setSubmitting] = useState(false)

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Errors = {
      firstName: validateName(form.firstName, 'first name'),
      lastName: validateName(form.lastName, 'last name'),
      email: validateEmail(form.email),
    }
    setErrors(nextErrors)
    setFormError(undefined)
    if (Object.values(nextErrors).some(Boolean)) return

    setSubmitting(true)
    const email = normaliseEmail(form.email)
    try {
      await authApi.signup({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), email })
      navigate('/verify-email', { state: { email, reason: 'signup' } })
    } catch (error) {
      const apiError = toAuthError(error)
      setFormError({ message: authErrorMessage(apiError, 'signup'), exists: apiError.status === 409 })
      setSubmitting(false)
    }
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle="Enter your details to get started with PaySplit."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <Alert
            tone="error"
            title={formError.message}
            action={
              formError.exists ? (
                <Link to="/login" state={{ email: normaliseEmail(form.email) }} className="text-sm font-medium text-primary hover:underline">
                  Sign in
                </Link>
              ) : undefined
            }
          />
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextInput
            label="First name"
            autoComplete="given-name"
            placeholder="Enter first name"
            value={form.firstName}
            onChange={(e) => update('firstName', e.target.value)}
            error={errors.firstName}
            required
          />
          <TextInput
            label="Last name"
            autoComplete="family-name"
            placeholder="Enter last name"
            value={form.lastName}
            onChange={(e) => update('lastName', e.target.value)}
            error={errors.lastName}
            required
          />
        </div>
        <TextInput
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          error={errors.email}
          hint="We'll send a 6-digit verification code to this address."
          required
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Continue
        </Button>
      </form>
    </AuthCard>
  )
}
