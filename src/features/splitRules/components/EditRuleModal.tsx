import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { splitRulesApi } from '../api'
import { destinationTypeLabel, isRulePaused, validateAllocation, validatePriority, valueToInput } from '../format'
import { ruleFormError, type RuleField } from '../messages'
import { PRIORITY_MAX, PRIORITY_MIN, RULE_NAME_MAX, type RuleMethod, type RuleStatus, type SplitRule, type UpdateRulePayload } from '../types'
import { AllocationExplainer } from './AllocationExplainer'
import { AllocationFields } from './AllocationFields'

interface Props {
  open: boolean
  onClose: () => void
  rule: SplitRule
  /** Called only after the backend confirms the change. */
  onSaved: (rule: SplitRule | null) => void
}

/** Edit Split Rule (PATCH /split-rules/{id}): name, priority, allocation and status. The destination stays the same. */
export function EditRuleModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Edit split rule" description={props.rule.name} size="lg">
      {props.open && <EditRuleForm {...props} />}
    </Modal>
  )
}

function EditRuleForm({ onClose, rule, onSaved }: Props) {
  const initialMethod: RuleMethod = rule.method ?? 'percentage'
  const initialStatus: RuleStatus | '' = isRulePaused(rule) ? 'paused' : rule.status?.toLowerCase() === 'active' ? 'active' : ''
  const [name, setName] = useState(rule.name)
  const [priority, setPriority] = useState(rule.priority !== null ? String(rule.priority) : '')
  const [method, setMethod] = useState<RuleMethod>(initialMethod)
  const [valueInput, setValueInput] = useState(valueToInput(rule.method, rule.value))
  const [status, setStatus] = useState<RuleStatus | ''>(initialStatus)
  const [errors, setErrors] = useState<Partial<Record<RuleField, string>>>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const allocation = validateAllocation(method, valueInput)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const next: Partial<Record<RuleField, string>> = {}
    const trimmed = name.trim()
    if (!trimmed) next.name = 'Enter a rule name.'
    else if (trimmed.length > RULE_NAME_MAX) next.name = `Use ${RULE_NAME_MAX} characters or fewer.`
    const p = validatePriority(priority)
    if (p.error) next.priority = p.error
    if (allocation.error) next.value = allocation.error
    setErrors(next)
    if (Object.keys(next).length || p.value === null || allocation.value === null) return

    // Send only what changed; method and value always travel together.
    const body: UpdateRulePayload = {}
    if (trimmed !== rule.name) body.name = trimmed
    if (p.value !== rule.priority) body.priority = p.value
    if (method !== rule.method || allocation.value !== rule.value) {
      body.method = method
      body.value = allocation.value
    }
    if (status && status !== initialStatus) body.status = status
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }
    setSaving(true)
    try {
      onSaved(await splitRulesApi.update(rule.id, body))
    } catch (error) {
      const result = ruleFormError(ensureApiError(error))
      if (result.field && result.field !== 'destination') setErrors({ [result.field]: result.message })
      else setFormError(result.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="rounded-control border border-border p-3 text-sm text-muted">
        {destinationTypeLabel(rule.destinationType)}: <span className="font-medium text-ink">{rule.destinationName ?? 'Not available'}</span>. The destination
        cannot be changed here. To send to a different place, delete this rule and create a new one.
      </p>
      <TextInput
        label="Rule name"
        required
        maxLength={RULE_NAME_MAX + 10}
        value={name}
        disabled={saving}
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
        value={priority}
        disabled={saving}
        onChange={(event) => {
          setPriority(event.target.value.replace(/[^\d]/g, '').slice(0, 3))
          setErrors((c) => ({ ...c, priority: undefined }))
        }}
        error={errors.priority}
        hint={`Rules run in priority order: 1 runs first. ${PRIORITY_MIN} to ${PRIORITY_MAX}.`}
      />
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
        disabled={saving}
      />
      {allocation.value !== null && <AllocationExplainer method={method} value={allocation.value} destinationName={rule.destinationName ?? 'this destination'} />}

      <fieldset>
        <legend className="text-sm font-medium text-label">Status</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {([
            ['active', 'Active', 'Runs whenever your salary is split.'],
            ['paused', 'Paused', 'Skipped until you resume it.'],
          ] as const).map(([value, label, help]) => (
            <label key={value} className="flex cursor-pointer gap-3 rounded-control border border-border-strong p-3 has-checked:border-primary has-checked:bg-primary-soft">
              <input type="radio" name="rule-status" value={value} checked={status === value} disabled={saving} onChange={() => setStatus(value)} className="mt-1 size-4 accent-primary" />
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
