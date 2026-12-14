import { Check } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { cn } from '../../../utils/cn'
import { formatNaira, nairaToKobo } from '../../../utils/money'
import { walletsApi } from '../api'
import { walletFormError } from '../messages'
import type { AccentOption, Category, Wallet, WalletPayload } from '../types'

const NAME_MAX = 60

interface Props {
  open: boolean
  onClose: () => void
  /** The wallet to edit; omit to create. */
  wallet?: Wallet
  categories: Category[] | undefined
  categoriesError: boolean
  onRetryCategories: () => void
  colours: AccentOption[]
  /** Called with the saved wallet (or null if the API did not return it). */
  onSaved: (wallet: Wallet | null) => void
  /** Footer labels; the setup checklist uses "Skip" and "Next". */
  cancelLabel?: string
  submitLabel?: string
}

type Errors = Partial<Record<'name' | 'categoryId' | 'accentColor' | 'targetAmount', string>>

function koboToInput(kobo: number | null): string {
  if (kobo === null) return ''
  const naira = Math.floor(kobo / 100)
  const rest = kobo % 100
  return rest ? `${naira}.${String(rest).padStart(2, '0')}` : String(naira)
}

/** Create Wallet / Edit Wallet dialog (POST /wallets, PATCH /wallets/{id}). */
export function WalletFormModal(props: Props) {
  // Remount the form each time the dialog opens so it starts from the wallet's current values.
  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={props.wallet ? 'Edit wallet' : 'Create new wallet'}
      description={props.wallet ? 'Update the details of this wallet.' : 'Set aside part of your salary for something that matters.'}
    >
      {props.open && <WalletForm {...props} />}
    </Modal>
  )
}

/** The wallet fields and footer on their own, shared with the setup checklist. */
export function WalletForm({ onClose, wallet, categories, categoriesError, onRetryCategories, colours, onSaved, cancelLabel = 'Cancel', submitLabel }: Omit<Props, 'open'>) {
  const formId = useId()
  const [name, setName] = useState(wallet?.name ?? '')
  const [categoryId, setCategoryId] = useState(wallet?.categoryId ?? categories?.find((c) => c.name === wallet?.categoryName)?.id ?? '')
  const [accentColor, setAccentColor] = useState<string>(wallet?.accentColor ?? '')
  const [noTarget, setNoTarget] = useState(wallet ? wallet.targetAmount === null : true)
  const [target, setTarget] = useState(koboToInput(wallet?.targetAmount ?? null))
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  function validate(): { ok: boolean; targetKobo: number | null } {
    const next: Errors = {}
    const trimmed = name.trim()
    if (!trimmed) next.name = 'Enter a wallet name.'
    else if (trimmed.length > NAME_MAX) next.name = `Use ${NAME_MAX} characters or fewer.`
    if (!categoryId) next.categoryId = 'Choose a category.'
    if (!accentColor) next.accentColor = 'Choose an accent colour.'
    let targetKobo: number | null = null
    if (!noTarget) {
      targetKobo = nairaToKobo(target)
      if (!target.trim()) next.targetAmount = 'Enter a target amount, or tick "No targeted amount".'
      else if (targetKobo === null) next.targetAmount = 'Enter an amount in naira, for example 150000 or 150,000.50.'
      else if (targetKobo <= 0) next.targetAmount = 'The target must be more than ₦0.'
    }
    setErrors(next)
    return { ok: Object.keys(next).length === 0, targetKobo }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const { ok, targetKobo } = validate()
    if (!ok) return
    setSaving(true)
    try {
      let saved: Wallet | null
      if (wallet) {
        // Send only what changed.
        const body: WalletPayload = {}
        if (name.trim() !== wallet.name) body.name = name.trim()
        if (categoryId !== wallet.categoryId) body.categoryId = categoryId
        if (accentColor !== wallet.accentColor) body.accentColor = accentColor
        if (targetKobo !== wallet.targetAmount) body.targetAmount = targetKobo
        if (Object.keys(body).length === 0) {
          onClose()
          return
        }
        saved = await walletsApi.update(wallet.id, body)
      } else {
        saved = await walletsApi.create({ name: name.trim(), categoryId, accentColor, targetAmount: targetKobo })
      }
      onSaved(saved)
    } catch (error) {
      const result = walletFormError(ensureApiError(error))
      if (result.field) setErrors((current) => ({ ...current, [result.field as string]: result.message }))
      else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  const targetPreview = !noTarget ? nairaToKobo(target) : null

  return (
    <form id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <TextInput
        label="Wallet name"
        required
        maxLength={NAME_MAX + 10}
        placeholder="e.g. Children's school fees"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setErrors((c) => ({ ...c, name: undefined }))
        }}
        error={errors.name}
        hint={`${name.trim().length}/${NAME_MAX} characters`}
      />

      {categoriesError && !categories ? (
        <Alert tone="error" title="Categories could not be loaded" action={<Button size="sm" variant="secondary" onClick={onRetryCategories}>Try again</Button>}>
          You need a category to save a wallet.
        </Alert>
      ) : (
        <Select
          label="Category"
          required
          placeholder={categories ? 'Select a category' : 'Loading categories…'}
          disabled={!categories}
          options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
          value={categoryId}
          onChange={(event) => {
            setCategoryId(event.target.value)
            setErrors((c) => ({ ...c, categoryId: undefined }))
          }}
          error={errors.categoryId}
        />
      )}

      <fieldset aria-describedby={errors.accentColor ? `${formId}-colour-error` : undefined}>
        <legend className="text-sm font-medium text-label">
          Accent colour <span className="text-danger" aria-hidden="true">*</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {colours.map((option) => {
            const selected = accentColor === option.value
            return (
              <label key={option.value} className="relative cursor-pointer" title={option.label}>
                <input
                  type="radio"
                  name={`${formId}-colour`}
                  value={option.value}
                  checked={selected}
                  onChange={() => {
                    setAccentColor(option.value)
                    setErrors((c) => ({ ...c, accentColor: undefined }))
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    'grid size-10 place-items-center rounded-full border-2 text-white transition-shadow',
                    'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary',
                    selected ? 'border-ink' : 'border-transparent',
                  )}
                  style={{ backgroundColor: option.hex }}
                >
                  {selected && <Check className="size-5" aria-hidden="true" />}
                </span>
                <span className="sr-only">{option.label}</span>
              </label>
            )
          })}
        </div>
        {errors.accentColor && (
          <p id={`${formId}-colour-error`} className="mt-1.5 text-sm text-danger">
            {errors.accentColor}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-2">
        <TextInput
          label="Target amount (optional)"
          leading="₦"
          inputMode="decimal"
          placeholder="e.g. 1,500,000"
          disabled={noTarget}
          value={noTarget ? '' : target}
          onChange={(event) => {
            setTarget(event.target.value)
            setErrors((c) => ({ ...c, targetAmount: undefined }))
          }}
          error={errors.targetAmount}
          hint={
            !noTarget && targetPreview
              ? `${formatNaira(targetPreview)}. A target is a goal only: it does not lock money in the wallet.`
              : 'A target is a goal only: it does not lock money in the wallet.'
          }
        />
        <Checkbox
          label="No targeted amount"
          checked={noTarget}
          onChange={(event) => {
            setNoTarget(event.target.checked)
            setErrors((c) => ({ ...c, targetAmount: undefined }))
          }}
        />
      </div>

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {cancelLabel}
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel ?? (wallet ? 'Save changes' : 'Create wallet')}
        </Button>
      </div>
    </form>
  )
}
