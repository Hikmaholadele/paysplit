import { LockKeyhole } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { TextInput } from '../../../components/ui/TextInput'
import { nigeriaIdentityErrorMessage } from '../messages'
import type { NigeriaIdentityRequest, NigeriaIdMethod } from '../types'
import { ID_LABELS, validateIdNumber } from '../validation'

const METHODS: Array<{ value: NigeriaIdMethod; label: string }> = [
  { value: 'bvn', label: 'Bank Verification Number (BVN)' },
  { value: 'nin', label: 'National ID (NIN)' },
]

const HELP: Record<NigeriaIdMethod, string> = {
  bvn: 'Your Bank Verification Number, the 11-digit number linked to your bank accounts.',
  nin: 'Your National Identification Number, printed on your NIN slip or national ID card.',
}

interface NigeriaIdFormProps {
  /** Calls the endpoint. Rejects with an ApiError on failure. */
  onSubmit: (body: NigeriaIdentityRequest) => Promise<void>
  /** Text of the submit button, or a function of the chosen method (e.g. "Verify BVN"). */
  submitLabel: string | ((method: NigeriaIdMethod) => string)
  /** Shown left of the submit button, e.g. a Previous button. */
  secondaryAction?: ReactNode
  /** Methods offered; defaults to BVN and NIN. */
  methods?: NigeriaIdMethod[]
}

/**
 * BVN or NIN entry. The number lives only in component state: it is sent
 * once, cleared on success, and never stored, logged or put in a URL.
 */
export function NigeriaIdForm({ onSubmit, submitLabel, secondaryAction, methods }: NigeriaIdFormProps) {
  const panelId = useId()
  const available = METHODS.filter((m) => !methods?.length || methods.includes(m.value))
  const [method, setMethod] = useState<NigeriaIdMethod>(available[0]?.value ?? 'bvn')
  const [idNumber, setIdNumber] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const label = ID_LABELS[method]

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const problem = validateIdNumber(method, idNumber)
    setFieldError(problem)
    setFormError(undefined)
    if (problem) return
    setSubmitting(true)
    try {
      await onSubmit({ method, idNumber })
      setIdNumber('')
    } catch (error) {
      setFormError(nigeriaIdentityErrorMessage(ensureApiError(error), method))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5" autoComplete="off">
      {available.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-label" id={`${panelId}-choice`}>
            Select identity verification method <span className="text-danger" aria-hidden="true">*</span>
          </span>
          <Tabs
            items={available}
            value={method}
            onChange={(next) => {
              setMethod(next)
              setIdNumber('')
              setFieldError(undefined)
              setFormError(undefined)
            }}
            label="Choose an identity number"
            controls={panelId}
            className="self-start"
          />
        </div>
      )}

      <div id={panelId} role={available.length > 1 ? 'tabpanel' : undefined} aria-labelledby={available.length > 1 ? `${panelId}-choice` : undefined} className="flex flex-col gap-5">
        <TextInput
          label={`${label} (11 digits)`}
          required
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={11}
          placeholder="Enter 11 digits"
          value={idNumber}
          onChange={(event) => {
            setIdNumber(event.target.value.replace(/\D/g, '').slice(0, 11))
            if (fieldError) setFieldError(undefined)
          }}
          error={fieldError}
          hint={HELP[method]}
          className="tracking-widest tabular-nums"
        />

        <div className="flex gap-3 rounded-card bg-subtle p-4 text-sm text-muted">
          <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            We use your {label} only to confirm your identity with our licensed verification partner. PaySplit does not keep
            it in your browser, and it does not give anyone access to your bank account.
          </p>
        </div>
      </div>

      {formError && <Alert tone="error">{formError}</Alert>}

      {secondaryAction ? (
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
          {secondaryAction}
          <Button type="submit" size="lg" loading={submitting}>
            {submitting ? 'Verifying…' : typeof submitLabel === 'function' ? submitLabel(method) : submitLabel}
          </Button>
        </div>
      ) : (
        <Button type="submit" size="lg" fullWidth loading={submitting} className="mt-4">
          {submitting ? 'Verifying…' : typeof submitLabel === 'function' ? submitLabel(method) : submitLabel}
        </Button>
      )}
    </form>
  )
}
