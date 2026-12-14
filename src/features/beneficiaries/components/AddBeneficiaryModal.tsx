import { CircleCheck } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Spinner } from '../../../components/ui/Spinner'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useResource } from '../../../hooks/useResource'
import type { Category } from '../../wallets/types'
import { banksApi, beneficiariesApi } from '../api'
import { NARRATION_MAX } from '../format'
import { banksError, beneficiaryFormError, resolveError, type BeneficiaryField } from '../messages'
import type { Beneficiary, ResolvedAccount } from '../types'
import { BankPicker } from './BankPicker'

interface Props {
  open: boolean
  onClose: () => void
  categories: Category[] | undefined
  categoriesError: boolean
  onRetryCategories: () => void
  /** Called only after the backend confirms the beneficiary was created. */
  onCreated: (beneficiary: Beneficiary | null, accountName: string) => void
  /** Footer labels; the setup checklist uses "Skip" and "Next". */
  cancelLabel?: string
  submitLabel?: string
}

type Resolution =
  | { state: 'idle' }
  | { state: 'loading'; key: string }
  | { state: 'resolved'; key: string; account: ResolvedAccount }
  | { state: 'failed'; key: string }

type Errors = Partial<Record<BeneficiaryField, string>>

const ACCOUNT_LENGTH = 10
const loadBanks = () => banksApi.list()
const keyOf = (bankCode: string, accountNumber: string) => `${bankCode}:${accountNumber}`

/** Add Beneficiary dialog: bank, account number, resolved name, category, narration. */
export function AddBeneficiaryModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Add beneficiary" description="Send part of every salary to someone you support.">
      {props.open && <AddBeneficiaryForm {...props} />}
    </Modal>
  )
}

/** The beneficiary fields and footer on their own, shared with the setup checklist. */
export function AddBeneficiaryForm({ onClose, categories, categoriesError, onRetryCategories, onCreated, cancelLabel = 'Cancel', submitLabel = 'Add beneficiary' }: Omit<Props, 'open'>) {
  const [bankCode, setBankCode] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [narration, setNarration] = useState('')
  const [resolution, setResolution] = useState<Resolution>({ state: 'idle' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const latest = useRef('')
  // Loaded each time the dialog opens; the backend caches the list for 24 hours.
  const banks = useResource(loadBanks)

  /** POST /beneficiaries/resolve once a bank is chosen and all 10 digits are entered. */
  async function resolve(bank: string, account: string) {
    const key = keyOf(bank, account)
    latest.current = key
    if (!bank || account.length !== ACCOUNT_LENGTH) {
      setResolution({ state: 'idle' })
      return
    }
    setResolution({ state: 'loading', key })
    setFormError(undefined)
    try {
      const result = await beneficiariesApi.resolve({ bankCode: bank, accountNumber: account })
      if (latest.current === key) setResolution({ state: 'resolved', key, account: result })
    } catch (error) {
      if (latest.current !== key) return
      const result = resolveError(ensureApiError(error))
      setResolution({ state: 'failed', key })
      if (result.field) setErrors((c) => ({ ...c, [result.field as string]: result.message }))
      else setFormError(result.message)
    }
  }

  const currentKey = keyOf(bankCode, accountNumber)
  const resolved = resolution.state === 'resolved' && resolution.key === currentKey ? resolution.account : null
  const resolving = resolution.state === 'loading' && resolution.key === currentKey

  function validate(): boolean {
    const next: Errors = {}
    if (!bankCode) next.bankCode = 'Choose the bank.'
    if (!accountNumber) next.accountNumber = 'Enter the 10-digit account number.'
    else if (accountNumber.length !== ACCOUNT_LENGTH) next.accountNumber = 'Account numbers have exactly 10 digits.'
    if (!categoryId) next.categoryId = 'Choose a category.'
    if (narration.trim().length > NARRATION_MAX) next.narration = `Use ${NARRATION_MAX} characters or fewer.`
    setErrors((current) => ({ ...current, ...next }))
    return Object.keys(next).length === 0 && !errors.accountNumber && !errors.bankCode
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    if (!validate()) return
    if (resolving) {
      setFormError('Still confirming the account name. Please wait a moment.')
      return
    }
    if (!resolved) {
      // Not looked up yet (or a lookup was interrupted): look it up so the name can be confirmed first.
      void resolve(bankCode, accountNumber)
      return
    }
    setSaving(true)
    try {
      const note = narration.trim()
      const created = await beneficiariesApi.create({ bankCode, accountNumber, categoryId, ...(note ? { narration: note } : {}) })
      onCreated(created, resolved.accountName)
    } catch (error) {
      const result = beneficiaryFormError(ensureApiError(error))
      if (result.field) setErrors((c) => ({ ...c, [result.field as string]: result.message }))
      else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <BankPicker
        banks={banks.data}
        loadError={banks.error ? banksError(banks.error) : null}
        onRetry={banks.reload}
        value={bankCode}
        disabled={saving}
        onChange={(code) => {
          setBankCode(code)
          setErrors((c) => ({ ...c, bankCode: undefined, accountNumber: undefined }))
          void resolve(code, accountNumber)
        }}
        error={errors.bankCode}
      />

      <div className="flex flex-col gap-2">
        <TextInput
          label="Account number"
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={ACCOUNT_LENGTH}
          placeholder="10-digit account number"
          value={accountNumber}
          disabled={saving}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '').slice(0, ACCOUNT_LENGTH)
            setAccountNumber(digits)
            setErrors((c) => ({ ...c, accountNumber: undefined, bankCode: undefined }))
            if (digits !== accountNumber) void resolve(bankCode, digits)
          }}
          error={errors.accountNumber}
          hint={!errors.accountNumber && accountNumber.length > 0 && accountNumber.length < ACCOUNT_LENGTH ? `${accountNumber.length}/${ACCOUNT_LENGTH} digits` : undefined}
        />
        <div aria-live="polite" className="min-h-6 text-sm">
          {resolving && (
            <span className="flex items-center gap-2 text-muted">
              <Spinner className="size-4" /> Confirming account name…
            </span>
          )}
          {resolved && (
            <span className="flex items-start gap-2 rounded-control bg-success-soft px-3 py-2 text-success">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="sr-only">Account name confirmed: </span>
                <span className="font-semibold">{resolved.accountName}</span>
                {resolved.bankName && <span className="text-muted"> · {resolved.bankName}</span>}
              </span>
            </span>
          )}
        </div>
      </div>

      {categoriesError && !categories ? (
        <Alert tone="error" title="Categories could not be loaded" action={<Button size="sm" variant="secondary" onClick={onRetryCategories}>Try again</Button>}>
          You need a category to add a beneficiary.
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
        placeholder="e.g. Monthly upkeep"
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

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {cancelLabel}
        </Button>
        <Button type="submit" loading={saving} disabled={resolving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
