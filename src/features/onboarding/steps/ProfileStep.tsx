import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { Alert, ErrorState, Skeleton } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { kycApi } from '../api'
import { profileErrorMessage } from '../messages'
import type { KycCountry, KycStatus } from '../types'
import { normalisePhone, phoneExample } from '../validation'

interface ProfileStepProps {
  countries: KycCountry[] | undefined
  countriesLoading: boolean
  countriesFailed: boolean
  onRetryCountries: () => void
  initialCountry: string | null
  initialPhone: string | null
  onSaved: (status: KycStatus, countryCode: string) => void
}

/** Step 1: country and mobile number (PUT /kyc/profile). */
export function ProfileStep({
  countries,
  countriesLoading,
  countriesFailed,
  onRetryCountries,
  initialCountry,
  initialPhone,
  onSaved,
}: ProfileStepProps) {
  const [countryCode, setCountryCode] = useState(initialCountry ?? '')
  const [phone, setPhone] = useState(initialPhone ?? '')
  const [errors, setErrors] = useState<{ country?: string; phone?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  if (countriesLoading && !countries) {
    return (
      <div className="flex flex-col gap-5" role="status" aria-label="Loading countries">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    )
  }
  if (countriesFailed && !countries) {
    return (
      <ErrorState
        title="We could not load the list of countries"
        description="You need it to continue. Check your connection and try again."
        onRetry={onRetryCountries}
      />
    )
  }

  const list = countries ?? []
  const country = list.find((c) => c.code === countryCode)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const next: typeof errors = {}
    if (!country) next.country = 'Select your country.'
    const phoneResult = normalisePhone(phone, country)
    if (country && !phoneResult.ok) next.phone = phoneResult.error
    setErrors(next)
    if (next.country || next.phone || !phoneResult.ok || !country) return

    setSaving(true)
    try {
      const status = await kycApi.updateProfile({ countryCode: country.code, phoneNumber: phoneResult.value })
      onSaved(status, country.code)
    } catch (error) {
      const apiError = ensureApiError(error)
      if (apiError.status === 400) setErrors({ phone: profileErrorMessage(apiError) })
      else setFormError(profileErrorMessage(apiError))
    } finally {
      setSaving(false)
    }
  }

  const example = country ? phoneExample(country.code) : undefined

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      {list.length === 0 ? (
        <Alert tone="warning" title="No countries available">
          PaySplit did not return any supported countries. Please try again later.
        </Alert>
      ) : (
        <Select
          label="Country of residence"
          required
          placeholder="Select your country"
          options={list.map((c) => ({ value: c.code, label: c.name }))}
          value={countryCode}
          onChange={(event) => {
            setCountryCode(event.target.value)
            setErrors((current) => ({ ...current, country: undefined }))
          }}
          error={errors.country}
          hint="This decides how we verify your identity in the next step."
        />
      )}

      <TextInput
        label="Mobile number"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        leading={country?.dialCode}
        placeholder={example ?? 'Select a country first'}
        disabled={!country}
        value={phone}
        onChange={(event) => {
          setPhone(event.target.value)
          setErrors((current) => ({ ...current, phone: undefined }))
        }}
        error={errors.phone}
        hint={country ? `Enter your ${country.name} number${example ? `, for example ${example}` : ''}.` : undefined}
        className={country ? 'pl-16!' : undefined}
      />

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Button type="submit" size="lg" loading={saving} disabled={list.length === 0}>
          {saving ? 'Saving…' : 'Save and continue'}
        </Button>
      </div>
    </form>
  )
}
