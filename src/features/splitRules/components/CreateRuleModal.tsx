import { Search, UserRound, WalletCards } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { Modal } from '../../../components/ui/Modal'
import { Alert, ErrorState, Skeleton } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { loadDestinations, type DestinationOption } from '../destinations'
import { allocationLabel, validateAllocation, validatePriority } from '../format'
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

const STEPS = [
  { key: 'details', label: 'Name and priority' },
  { key: 'destination', label: 'Destination' },
  { key: 'allocation', label: 'Allocation' },
  { key: 'review', label: 'Review' },
] as const
type Step = (typeof STEPS)[number]['key']

const fieldStep: Record<RuleField, Step> = { name: 'details', priority: 'details', destination: 'destination', value: 'allocation' }

/** Guided Create Split Rule flow: details, destination, allocation, review, then POST /split-rules. */
export function CreateRuleModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Create split rule" description="Choose where part of each salary goes." size="lg">
      {props.open && <CreateRuleForm {...props} />}
    </Modal>
  )
}

function CreateRuleForm({ onClose, kycApproved, onCreated }: Props) {
  const destinations = useResource(loadDestinations)
  const [step, setStep] = useState<Step>('details')
  const [name, setName] = useState('')
  const [priority, setPriority] = useState('')
  const [priorityTouched, setPriorityTouched] = useState(false)
  const [destinationType, setDestinationType] = useState<DestinationType>('wallet')
  const [destinationId, setDestinationId] = useState('')
  const [method, setMethod] = useState<RuleMethod>('percentage')
  const [valueInput, setValueInput] = useState('')
  const [startPaused, setStartPaused] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<RuleField, string>>>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const stepIndex = STEPS.findIndex((s) => s.key === step)

  // Move focus to the new step's heading so keyboard and screen reader users land on it.
  useEffect(() => {
    if (stepIndex > 0) headingRef.current?.focus()
  }, [stepIndex])

  const rules = destinations.data?.rules
  const suggestedPriority = useMemo(() => {
    if (!rules) return null
    const used = rules.map((r) => r.priority ?? 0)
    return Math.min(PRIORITY_MAX, Math.max(0, ...used) + 1)
  }, [rules])
  const priorityValue = priorityTouched ? priority : (priority || (suggestedPriority !== null ? String(suggestedPriority) : ''))
  const sharedPriority = rules?.find((r) => r.priority !== null && String(r.priority) === priorityValue.trim())

  const options = destinations.data ? (destinationType === 'wallet' ? destinations.data.wallets : destinations.data.beneficiaries) : undefined
  const selected = options?.find((o) => o.id === destinationId) ?? null
  const allocation = validateAllocation(method, valueInput)

  function validateStep(target: Step): boolean {
    const next: Partial<Record<RuleField, string>> = {}
    if (target === 'details') {
      const trimmed = name.trim()
      if (!trimmed) next.name = 'Enter a rule name.'
      else if (trimmed.length > RULE_NAME_MAX) next.name = `Use ${RULE_NAME_MAX} characters or fewer.`
      const p = validatePriority(priorityValue)
      if (p.error) next.priority = p.error
    }
    if (target === 'destination') {
      if (!selected) next.destination = `Choose a ${destinationType}.`
      else if (selected.assignedRule) next.destination = 'This destination already has a split rule. Choose another one.'
    }
    if (target === 'allocation' && allocation.error) next.value = allocation.error
    setErrors((current) => ({ ...current, ...next }))
    return Object.keys(next).length === 0
  }

  function goNext() {
    setFormError(undefined)
    if (!validateStep(step)) return
    setStep(STEPS[stepIndex + 1].key)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (step !== 'review') {
      goNext()
      return
    }
    setFormError(undefined)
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
      if (result.field) {
        setErrors((c) => ({ ...c, [result.field as string]: result.message }))
        setStep(fieldStep[result.field])
      } else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <ol className="grid grid-cols-4 gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === stepIndex ? 'step' : undefined} className="flex flex-col gap-1.5">
            <span className={cn('h-1.5 rounded-full', i <= stepIndex ? 'bg-primary' : 'bg-border')} aria-hidden="true" />
            <span className={cn('text-xs', i === stepIndex ? 'font-medium text-ink' : 'text-muted', 'hidden sm:block')}>{s.label}</span>
            <span className="sr-only">
              {i < stepIndex ? 'Completed: ' : i === stepIndex ? 'Current: ' : ''}
              {s.label}
            </span>
          </li>
        ))}
      </ol>
      <h3 ref={headingRef} tabIndex={-1} className="text-base font-medium text-ink outline-none">
        Step {stepIndex + 1} of {STEPS.length}: {STEPS[stepIndex].label}
      </h3>

      {step === 'details' && (
        <div className="flex flex-col gap-5">
          <TextInput
            label="Rule name"
            required
            placeholder="e.g. Mum's monthly upkeep"
            maxLength={RULE_NAME_MAX + 10}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setErrors((c) => ({ ...c, name: undefined }))
            }}
            error={errors.name}
            hint={`${name.trim().length}/${RULE_NAME_MAX} characters`}
          />
          <TextInput
            label="Priority"
            required
            inputMode="numeric"
            placeholder={destinations.loading ? 'Loading…' : `${PRIORITY_MIN} to ${PRIORITY_MAX}`}
            value={priorityValue}
            onChange={(event) => {
              setPriorityTouched(true)
              setPriority(event.target.value.replace(/[^\d]/g, '').slice(0, 3))
              setErrors((c) => ({ ...c, priority: undefined }))
            }}
            error={errors.priority}
            hint={
              <>
                Rules run in priority order: 1 runs first. Use a whole number from {PRIORITY_MIN} to {PRIORITY_MAX}.
                {sharedPriority && ` "${sharedPriority.name}" also has priority ${sharedPriority.priority}.`}
              </>
            }
          />
        </div>
      )}

      {step === 'destination' && (
        <DestinationStep
          loading={destinations.loading && !destinations.data}
          failed={!!destinations.error && !destinations.data}
          onRetry={destinations.reload}
          type={destinationType}
          onTypeChange={(type) => {
            setDestinationType(type)
            setDestinationId('')
            setErrors((c) => ({ ...c, destination: undefined }))
          }}
          options={options}
          value={destinationId}
          onChange={(id) => {
            setDestinationId(id)
            setErrors((c) => ({ ...c, destination: undefined }))
          }}
          error={errors.destination}
        />
      )}

      {step === 'allocation' && (
        <div className="flex flex-col gap-4">
          <AllocationFields
            method={method}
            onMethodChange={(m) => {
              setMethod(m)
              setErrors((c) => ({ ...c, value: undefined }))
            }}
            value={valueInput}
            onValueChange={(v) => {
              setValueInput(v)
              setErrors((c) => ({ ...c, value: undefined }))
            }}
            error={errors.value}
          />
          {selected && allocation.value !== null && <AllocationExplainer method={method} value={allocation.value} destinationName={selected.name} />}
        </div>
      )}

      {step === 'review' && selected && allocation.value !== null && (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-3 rounded-control border border-border p-4 text-sm sm:grid-cols-2">
            <ReviewItem label="Rule name" value={name.trim()} onEdit={() => setStep('details')} />
            <ReviewItem label="Priority" value={priorityValue.trim()} onEdit={() => setStep('details')} />
            <ReviewItem
              label={selected.type === 'wallet' ? 'Wallet' : 'Beneficiary'}
              value={selected.name}
              detail={selected.detail}
              onEdit={() => setStep('destination')}
            />
            <ReviewItem
              label={method === 'fixed' ? 'Fixed amount' : 'Percentage'}
              value={allocationLabel({ method, value: allocation.value }) ?? ''}
              onEdit={() => setStep('allocation')}
            />
          </dl>
          <AllocationExplainer method={method} value={allocation.value} destinationName={selected.name} />
          {selected.paused && (
            <Alert tone="warning">This beneficiary is paused. Splits skip paused beneficiaries until you resume them.</Alert>
          )}
          {kycApproved === false && (
            <Alert tone="info">Splits run only after your identity is verified. The backend decides whether this rule can be activated now.</Alert>
          )}
          <Checkbox
            label="Create the rule as paused. It will not run until you resume it."
            checked={startPaused}
            onChange={(event) => setStartPaused(event.target.checked)}
          />
        </div>
      )}

      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-between">
        <Button variant="secondary" onClick={stepIndex === 0 ? onClose : () => setStep(STEPS[stepIndex - 1].key)} disabled={saving}>
          {stepIndex === 0 ? 'Cancel' : 'Back'}
        </Button>
        <Button type="submit" loading={saving}>
          {step === 'review' ? (startPaused ? 'Create paused rule' : 'Activate split rule') : 'Continue'}
        </Button>
      </div>
    </form>
  )
}

function ReviewItem({ label, value, detail, onEdit }: { label: string; value: string; detail?: string | null; onEdit: () => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
      <dt className="text-muted">{label}</dt>
      <dd className="row-span-3 self-start">
        <button type="button" onClick={onEdit} className="text-sm font-medium text-primary hover:underline">
          Change<span className="sr-only"> {label.toLowerCase()}</span>
        </button>
      </dd>
      <dd className="font-medium break-words text-ink tabular-nums">{value}</dd>
      {detail && <dd className="text-xs text-muted">{detail}</dd>}
    </div>
  )
}

interface DestinationStepProps {
  loading: boolean
  failed: boolean
  onRetry: () => void
  type: DestinationType
  onTypeChange: (type: DestinationType) => void
  options: DestinationOption[] | undefined
  value: string
  onChange: (id: string) => void
  error?: string
}

function DestinationStep({ loading, failed, onRetry, type, onTypeChange, options, value, onChange, error }: DestinationStepProps) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = (options ?? []).filter((o) => !term || o.name.toLowerCase().includes(term) || (o.detail ?? '').toLowerCase().includes(term))
  const free = (options ?? []).filter((o) => !o.assignedRule).length

  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="text-sm font-medium text-label">Destination type</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {([
            ['wallet', 'Move to wallet', 'Set money aside in one of your wallets.', WalletCards],
            ['beneficiary', 'Send to beneficiary', 'Transfer to someone you support.', UserRound],
          ] as const).map(([v, label, help, Icon]) => (
            <label key={v} className="flex cursor-pointer gap-3 rounded-control border border-border-strong p-3 has-checked:border-primary has-checked:bg-primary-soft">
              <input type="radio" name="destination-type" value={v} checked={type === v} onChange={() => onTypeChange(v)} className="mt-1 size-4 accent-primary" />
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="text-sm">
                <span className="block font-medium text-ink">{label}</span>
                <span className="block text-muted">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {loading ? (
        <div className="flex flex-col gap-2" role="status" aria-label="Loading destinations">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : failed ? (
        <ErrorState className="py-4" title="Destinations could not be loaded" description="We need your wallets, beneficiaries and rules to continue." onRetry={onRetry} />
      ) : options && options.length === 0 ? (
        <Alert tone="info" title={type === 'wallet' ? 'No wallet yet' : 'No beneficiary yet'}>
          {type === 'wallet' ? 'Create a wallet first, then come back to add a rule for it. ' : 'Add a beneficiary first, then come back to add a rule for them. '}
          <Link to={type === 'wallet' ? '/destinations' : '/destinations?tab=beneficiaries'} className="font-medium text-primary hover:underline">
            Go to destinations
          </Link>
        </Alert>
      ) : options ? (
        <fieldset aria-describedby={error ? 'destination-error' : 'destination-hint'}>
          <legend className="text-sm font-medium text-label">
            Choose a {type} <span className="text-danger" aria-hidden="true">*</span>
          </legend>
          <p id="destination-hint" className="mt-1 text-sm text-subtle-ink">
            Each {type} can have only one rule. {free === 0 ? `Every ${type} already has a rule.` : ''}
          </p>
          {options.length > 6 && (
            <div className="mt-2">
              <TextInput label={`Search ${type === 'wallet' ? 'wallets' : 'beneficiaries'}`} hideLabel type="search" leading={<Search className="size-4" />} placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          )}
          <ul className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto p-0.5">
            {shown.map((o) => {
              const taken = !!o.assignedRule
              return (
                <li key={o.id}>
                  <label
                    className={cn(
                      'flex gap-3 rounded-control border p-3 text-sm',
                      taken ? 'cursor-not-allowed border-border bg-subtle' : 'cursor-pointer border-border-strong has-checked:border-primary has-checked:bg-primary-soft',
                    )}
                  >
                    <input type="radio" name="destination" value={o.id} checked={value === o.id} disabled={taken} onChange={() => onChange(o.id)} className="mt-1 size-4 accent-primary" />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block font-medium', taken ? 'text-muted' : 'text-ink')}>{o.name}</span>
                      {o.detail && <span className="block text-muted tabular-nums">{o.detail}</span>}
                      {taken && <span className="block text-muted">Already has a rule: "{o.assignedRule?.name}"</span>}
                      {!taken && o.paused && <span className="block text-warning">Paused beneficiary</span>}
                    </span>
                  </label>
                </li>
              )
            })}
            {shown.length === 0 && <li className="text-sm text-muted">Nothing matches "{query.trim()}".</li>}
          </ul>
          {error && (
            <p id="destination-error" className="mt-1.5 text-sm text-danger">
              {error}
            </p>
          )}
        </fieldset>
      ) : null}
    </div>
  )
}
