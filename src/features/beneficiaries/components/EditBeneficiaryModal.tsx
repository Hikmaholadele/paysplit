import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import type { Category } from '../../wallets/types'
import { beneficiariesApi } from '../api'
import { isPaused, maskedAccount, NARRATION_MAX } from '../format'
import { beneficiaryFormError, type BeneficiaryField } from '../messages'
import type { Beneficiary, BeneficiaryStatus, UpdateBeneficiaryPayload } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  beneficiary: Beneficiary
  categories: Category[] | undefined
  categoriesError: boolean
  onRetryCategories: () => void
  /** Called only after the backend confirms the change. */
  onSaved: (beneficiary: Beneficiary | null) => void
}

/** Edit Beneficiary (PATCH /beneficiaries/{id}): category, narration and status. Bank and account cannot change. */
export function EditBeneficiaryModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Edit beneficiary" description={props.beneficiary.name}>
      {props.open && <EditForm {...props} />}
    </Modal>
  )
}

function EditForm({ onClose, beneficiary, categories, categoriesError, onRetryCategories, onSaved }: Props) {
  const initialCategory = beneficiary.categoryId ?? categories?.find((c) => c.name === beneficiary.categoryName)?.id ?? ''
  const initialStatus: BeneficiaryStatus | '' = isPaused(beneficiary) ? 'paused' : beneficiary.status?.toLowerCase() === 'active' ? 'active' : ''
  const [categoryId, setCategoryId] = useState(initialCategory)
  const [narration, setNarration] = useState(beneficiary.narration ?? '')
  const [status, setStatus] = useState<BeneficiaryStatus | ''>(initialStatus)
  const [errors, setErrors] = useState<Partial<Record<BeneficiaryField, string>>>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const next: Partial<Record<BeneficiaryField, string>> = {}
    if (!categoryId) next.categoryId = 'Choose a category.'
    if (narration.trim().length > NARRATION_MAX) next.narration = `Use ${NARRATION_MAX} characters or fewer.`
    setErrors(next)
    if (Object.keys(next).length) return

    // Send only what changed.
    const body: UpdateBeneficiaryPayload = {}
    if (categoryId !== initialCategory) body.categoryId = categoryId
    const note = narration.trim()
    if (note !== (beneficiary.narration ?? '')) body.narration = note || null
    if (status && status !== initialStatus) body.status = status
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }
    setSaving(true)
    try {
      onSaved(await beneficiariesApi.update(beneficiary.id, body))
    } catch (error) {
      const result = beneficiaryFormError(ensureApiError(error))
      if (result.field === 'categoryId' || result.field === 'narration') setErrors({ [result.field]: result.message })
      else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 rounded-control border border-border p-3 text-sm">
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-muted">Bank</dt>
            <dd className="font-medium text-ink">{beneficiary.bankName ?? 'Not available'}</dd>
          </div>
          <div>
            <dt className="text-muted">Account</dt>
            <dd className="font-medium text-ink tabular-nums">{maskedAccount(beneficiary) ?? 'Not available'}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">The bank and account number cannot be changed. To send to a different account, add a new beneficiary.</p>
      </div>

      {categoriesError && !categories ? (
        <Alert tone="error" title="Categories could not be loaded" action={<Button size="sm" variant="secondary" onClick={onRetryCategories}>Try again</Button>}>
          Try again to change the category.
        </Alert>
      ) : (
        <Select
          label="Category"
          required
          placeholder={categories ? 'Select a category' : 'Loading categories…'}
          disabled={!categories || saving}
          options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
          value={categoryId}
          onChange={(event) => {
            setCategoryId(event.target.value)
            setErrors((c) => ({ ...c, categoryId: undefined }))
          }}
          error={errors.categoryId}
        />
      )}

      <TextInput
        label="Narration (optional)"
        maxLength={NARRATION_MAX + 20}
        value={narration}
        disabled={saving}
        onChange={(event) => {
          setNarration(event.target.value)
          setErrors((c) => ({ ...c, narration: undefined }))
        }}
        error={errors.narration}
        hint={`Shown on the transfer. ${narration.trim().length}/${NARRATION_MAX} characters`}
      />

      <fieldset>
        <legend className="text-sm font-medium text-label">Status</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {([
            ['active', 'Active', 'Receives money from your split rules.'],
            ['paused', 'Paused', 'Skipped by your splits until you resume it.'],
          ] as const).map(([value, label, help]) => (
            <label key={value} className="flex cursor-pointer gap-3 rounded-control border border-border-strong p-3 has-checked:border-primary has-checked:bg-primary-soft">
              <input
                type="radio"
                name="beneficiary-status"
                value={value}
                checked={status === value}
                disabled={saving}
                onChange={() => setStatus(value)}
                className="mt-1 size-4 accent-primary"
              />
              <span className="text-sm">
                <span className="block font-medium text-ink">{label}</span>
                <span className="block text-muted">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </div>
    </form>
  )
}
