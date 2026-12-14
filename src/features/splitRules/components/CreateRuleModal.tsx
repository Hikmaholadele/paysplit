import { HandCoins, UsersRound } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Alert, ErrorState, Skeleton } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { loadDestinations } from '../destinations'
import { validateAllocation, validatePriority } from '../format'
import { ruleFormError, type RuleField } from '../messages'
import { splitRulesApi } from '../api'
import { PRIORITY_MAX, PRIORITY_MIN, RULE_NAME_MAX, type DestinationType, type RuleMethod, type SplitRule } from '../types'
import { AllocationFields } from './AllocationFields'
import { AllocationExplainer } from './AllocationExplainer'

interface Props {
  open: boolean
  onClose: () => void
  /** False while identity verification is not approved; splits will not run yet. */
  kycApproved: boolean | null
  /** Called only after the backend confirms the rule was created. */
  onCreated: (rule: SplitRule | null, name: string) => void
}

const PRIORITIES = Array.from({ length: PRIORITY_MAX - PRIORITY_MIN + 1 }, (_, i) => ({ value: String(PRIORITY_MIN + i), label: String(PRIORITY_MIN + i) }))

/** Create Split Rule dialog (POST /split-rules), laid out as the Figma rule form. */
export function CreateRuleModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Create split rule" description="Choose where part of each salary goes." size="lg">
      {props.open && <CreateRuleForm onCancel={props.onClose} kycApproved={props.kycApproved} onCreated={props.onCreated} />}
    </Modal>
  )
}

interface FormProps {
  onCancel: () => void
  kycApproved: boolean | null
  onCreated: (rule: SplitRule | null, name: string) => void
  /** Label of the left footer button (e.g. "Skip" in the setup checklist). */
  cancelLabel?: string
  /** Label of the submit button when the rule will be active. */
  submitLabel?: string
  /** Heading shown above the fields, e.g. "Create First Split Rule". */
  heading?: ReactNode
}

/**
 * Single-page rule form from the Figma frames: name and priority, destination
 * type cards, destination, allocation method and value. Shared by the
 * Split Rules page and the setup checklist.
 */
export function CreateRuleForm({ onCancel, kycApproved, onCreated, cancelLabel = 'Cancel', submitLabel = 'Activate split rule', heading }: FormProps) {
  const destinations = useResource(loadDestinations)
  const [name, setName] = useState('')
  const [priority, setPriority] = useState('')
  const [destinationType, setDestinationType] = useState<DestinationType>('wallet')
  const [destinationId, setDestinationId] = useState('')
  const [method, setMethod] = useState<RuleMethod>('fixed')
  const [valueInput, setValueInput] = useState('')
  const [startPaused, setStartPaused] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<RuleField, string>>>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  const rules = destinations.data?.rules
  const suggestedPriority = useMemo(() => {
    if (!rules) return null
    const used = rules.map((r) => r.priority ?? 0)
    return Math.min(PRIORITY_MAX, Math.max(0, ...used) + 1)
  }, [rules])
  const priorityValue = priority || (suggestedPriority !== null ? String(suggestedPriority) : '')
  const sharedPriority = rules?.find((r) => r.priority !== null && String(r.priority) === priorityValue)

  const options = destinations.data ? (destinationType === 'wallet' ? destinations.data.wallets : destinations.data.beneficiaries) : undefined
  const selected = options?.find((o) => o.id === destinationId) ?? null
  const allocation = validateAllocation(method, valueInput)
  const clear = (field: RuleField) => setErrors((c) => ({ ...c, [field]: undefined }))

  function validate(): boolean {
    const next: Partial<Record<RuleField, string>> = {}
    const trimmed = name.trim()
    if (!trimmed) next.name = 'Enter a rule name.'
    else if (trimmed.length > RULE_NAME_MAX) next.name = `Use ${RULE_NAME_MAX} characters or fewer.`
    const p = validatePriority(priorityValue)
    if (p.error) next.priority = p.error
    if (!selected) next.destination = `Choose a ${destinationType}.`
    else if (selected.assignedRule) next.destination = 'This destination already has a split rule. Choose another one.'
    if (allocation.error) next.value = allocation.error
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    if (!validate()) return
    const p = validatePriority(priorityValue)
    if (!selected || p.value === null || allocation.value === null) return
    setSaving(true)
    try {
      const created = await splitRulesApi.create({
        name: name.trim(),
        priority: p.value,
        destinationType: selected.type,
        ...(selected.type === 'wallet' ? { walletId: selected.id } : { beneficiaryId: selected.id }),
        method,
        value: allocation.value,
        status: startPaused ? 'paused' : 'active',
      })
      onCreated(created, name.trim())
    } catch (error) {
      const result = ruleFormError(ensureApiError(error))
      if (result.field) setErrors((c) => ({ ...c, [result.field as string]: result.message }))
      else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  const free = (options ?? []).filter((o) => !o.assignedRule).length

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      {heading}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput
          label="Rule name"
          required
          placeholder="e.g. Payment for gbese"
          maxLength={RULE_NAME_MAX + 10}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            clear('name')
          }}
          error={errors.name}
          hint={`${name.trim().length}/${RULE_NAME_MAX} characters`}
        />
        <Select
          label="Priority"
          required
          options={PRIORITIES}
          placeholder={destinations.loading && !rules ? 'Loading…' : 'Choose'}
          value={priorityValue}
          onChange={(event) => {
            setPriority(event.target.value)
            clear('priority')
          }}
          error={errors.priority}
          hint={
            <>
              1 runs first.
              {sharedPriority && ` "${sharedPriority.name}" also has priority ${sharedPriority.priority}.`}
            </>
          }
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-label">
          Destination type <span className="text-danger" aria-hidden="true">*</span>
        </legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {([
            ['wallet', 'Move to Wallet', 'Internal budget, savings account', HandCoins],
            ['beneficiary', 'Send to Beneficiary', 'External bank payout', UsersRound],
          ] as const).map(([v, label, help, Icon]) => (
            <label
              key={v}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-control border p-3 has-focus-visible:outline-2 has-focus-visible:outline-primary',
                destinationType === v ? 'border-ink' : 'border-border',
              )}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-subtle text-ink" aria-hidden="true">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium text-ink">{label}</span>
                <span className="block truncate text-muted">{help}</span>
              </span>
              <input
                type="radio"
                name="destination-type"
                value={v}
                checked={destinationType === v}
                onChange={() => {
                  setDestinationType(v)
                  setDestinationId('')
                  clear('destination')
                }}
                className="size-5 shrink-0 accent-ink"
              />
            </label>
          ))}
        </div>
      </fieldset>

      {destinations.loading && !destinations.data ? (
        <div role="status" aria-label="Loading destinations">
          <Skeleton className="h-12" />
        </div>
      ) : destinations.error && !destinations.data ? (
        <ErrorState className="py-4" title="Destinations could not be loaded" description="We need your wallets, beneficiaries and rules to continue." onRetry={destinations.reload} />
      ) : options && options.length === 0 ? (
        <Alert tone="info" title={destinationType === 'wallet' ? 'No wallet yet' : 'No beneficiary yet'}>
          {destinationType === 'wallet' ? 'Create a wallet first, then add a rule for it. ' : 'Add a beneficiary first, then add a rule for them. '}
          <Link to={destinationType === 'wallet' ? '/destinations' : '/destinations?tab=beneficiaries'} className="font-medium text-primary hover:underline">
            Go to destinations
          </Link>
        </Alert>
      ) : options ? (
        <Select
          label={destinationType === 'wallet' ? 'Select wallet' : 'Select beneficiary'}
          required
          placeholder={destinationType === 'wallet' ? 'Choose a wallet' : 'Choose a beneficiary'}
          options={options.map((o) => ({
            value: o.id,
            label: `${o.name}${o.detail ? ` (${o.detail.replace(/^Balance /, 'current bal: ')})` : ''}${o.assignedRule ? ` — already has rule "${o.assignedRule.name}"` : o.paused ? ' — paused' : ''}`,
            disabled: !!o.assignedRule,
          }))}
          value={destinationId}
          onChange={(event) => {
            setDestinationId(event.target.value)
            clear('destination')
          }}
          error={errors.destination}
          hint={`Each ${destinationType} can have only one rule.${free === 0 ? ` Every ${destinationType} already has a rule.` : ''}`}
        />
      ) : null}

      <AllocationFields
        method={method}
        onMethodChange={(m) => {
          setMethod(m)
          clear('value')
        }}
        value={valueInput}
        onValueChange={(v) => {
          setValueInput(v)
          clear('value')
        }}
        error={errors.value}
      />
      {selected && allocation.value !== null && <AllocationExplainer method={method} value={allocation.value} destinationName={selected.name} />}
      {selected?.paused && <Alert tone="warning">This beneficiary is paused. Splits skip paused beneficiaries until you resume them.</Alert>}
      {kycApproved === false && <Alert tone="info">Splits run only after your identity is verified. The backend decides whether this rule can be activated now.</Alert>}
      <Checkbox label="Create the rule as paused. It will not run until you resume it." checked={startPaused} onChange={(event) => setStartPaused(event.target.checked)} />

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving} className="order-2 sm:order-1">
          {cancelLabel}
        </Button>
        <Button type="submit" loading={saving} className="order-1 sm:order-2">
          {startPaused ? 'Create paused rule' : submitLabel}
        </Button>
      </div>
    </form>
  )
}
