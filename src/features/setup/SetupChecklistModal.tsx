import { BriefcaseBusiness, FileUser, PiggyBank, Workflow, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ensureApiError } from '../../api/errors'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Alert, ErrorState, Skeleton } from '../../components/ui/States'
import { TextInput } from '../../components/ui/TextInput'
import { useResource } from '../../hooks/useResource'
import { cn } from '../../utils/cn'
import { formatNaira, nairaToKobo } from '../../utils/money'
import { AddBeneficiaryForm } from '../beneficiaries/components/AddBeneficiaryModal'
import { dashboardApi } from '../dashboard/api'
import type { IncomeSource } from '../dashboard/types'
import { incomeApi } from '../settings/api'
import { incomeError } from '../settings/messages'
import { validateEmployer, validatePaydayDay } from '../settings/validation'
import { CreateRuleForm } from '../splitRules/components/CreateRuleModal'
import { WalletForm } from '../wallets/components/WalletFormModal'
import { useWalletOptions } from '../wallets/useWalletOptions'

const STEPS: Array<{ key: Step; label: string; hint: string; icon: LucideIcon }> = [
  { key: 'income', label: 'Income', hint: 'Salary Info', icon: BriefcaseBusiness },
  { key: 'wallet', label: 'Wallets', hint: 'Savings Pocket', icon: PiggyBank },
  { key: 'recipient', label: 'Recipients', hint: 'Beneficiary', icon: FileUser },
  { key: 'rule', label: 'Rules', hint: 'Split Strategy', icon: Workflow },
]
type Step = 'income' | 'wallet' | 'recipient' | 'rule'

interface Props {
  open: boolean
  onClose: () => void
  /** Called after anything was saved, so the dashboard can reload. */
  onChanged: () => void
  kycApproved: boolean | null
}

/**
 * "Configure your Salary Partitions" from the Figma Setup Checklist frames:
 * income (PUT /setup/income), a wallet (POST /wallets), a beneficiary
 * (POST /beneficiaries) and a first split rule (POST /split-rules). Each
 * step saves through the same API calls as the rest of the app; Skip moves
 * on without saving anything.
 */
export function SetupChecklistModal({ open, onClose, onChanged, kycApproved }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Configure your Salary Partitions" description="Complete 4 steps to activate automated payroll distribution." size="lg" centered>
      {open && <SetupFlow onClose={onClose} onChanged={onChanged} kycApproved={kycApproved} />}
    </Modal>
  )
}

function SetupFlow({ onClose, onChanged, kycApproved }: Omit<Props, 'open'>) {
  const [step, setStep] = useState<Step>('income')
  const [saved, setSaved] = useState<Partial<Record<Step, string>>>({})
  const headingRef = useRef<HTMLHeadingElement>(null)
  const index = STEPS.findIndex((s) => s.key === step)
  const { categories, colourOptions } = useWalletOptions()
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  const next = () => (index < STEPS.length - 1 ? setStep(STEPS[index + 1].key) : onClose())
  const markSaved = (key: Step, message: string) => {
    setSaved((c) => ({ ...c, [key]: message }))
    onChanged()
    next()
  }

  const titles: Record<Step, string> = {
    income: 'Salary Income Source',
    wallet: 'Create a Savings Wallet',
    recipient: 'Add a Recipient',
    rule: 'Create First Split Rule',
  }

  return (
    <div className="flex flex-col gap-5">
      <ol className="grid grid-cols-4" aria-label="Setup steps">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <li key={s.key} aria-current={i === index ? 'step' : undefined} className="relative flex flex-col items-center text-center">
              {i > 0 && <span aria-hidden="true" className={cn('absolute top-6 right-1/2 h-0.5 w-full -translate-y-1/2', i <= index ? 'bg-brand' : 'bg-border')} />}
              <span
                aria-hidden="true"
                className={cn('relative grid size-12 place-items-center rounded-xl border', i <= index ? 'border-brand/40 bg-brand-soft text-primary' : 'border-border bg-surface text-subtle-ink')}
              >
                <Icon className="size-5" />
              </span>
              <span className={cn('mt-2 text-sm sm:text-base', i === index ? 'font-medium text-ink' : 'text-ink')}>{s.label}</span>
              <span className="hidden text-xs text-muted sm:block">{s.hint}</span>
              <span className="sr-only">{saved[s.key] ? ', saved' : i < index ? ', skipped' : i === index ? ', current step' : ''}</span>
            </li>
          )
        })}
      </ol>

      <h3 ref={headingRef} tabIndex={-1} className="text-lg font-medium text-ink outline-none">
        {titles[step]}
      </h3>

      {index > 0 && saved[STEPS[index - 1].key] && (
        <Alert tone="success">{saved[STEPS[index - 1].key]}</Alert>
      )}

      {step === 'income' && <IncomeStep onSkip={next} onSaved={() => markSaved('income', 'Your income details were saved.')} />}
      {step === 'wallet' && (
        <WalletForm
          key="wallet"
          onClose={next}
          categories={categories.data}
          categoriesError={!!categories.error}
          onRetryCategories={categories.reload}
          colours={colourOptions}
          onSaved={(wallet) => markSaved('wallet', wallet ? `"${wallet.name}" was created.` : 'Your wallet was created.')}
          cancelLabel="Skip"
          submitLabel="Next"
        />
      )}
      {step === 'recipient' && (
        <AddBeneficiaryForm
          key="recipient"
          onClose={next}
          categories={categories.data}
          categoriesError={!!categories.error}
          onRetryCategories={categories.reload}
          onCreated={(_b, accountName) => markSaved('recipient', `${accountName} was added as a beneficiary.`)}
          cancelLabel="Skip"
          submitLabel="Next"
        />
      )}
      {step === 'rule' && (
        <CreateRuleForm
          key="rule"
          onCancel={onClose}
          kycApproved={kycApproved}
          onCreated={() => {
            onChanged()
            onClose()
          }}
          cancelLabel="Skip"
          submitLabel="Complete Setup & Launch Dashboard"
        />
      )}
    </div>
  )
}

const loadIncome = () => dashboardApi.income()
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))

function koboToInput(kobo: number | null): string {
  if (kobo === null) return ''
  const naira = Math.floor(kobo / 100)
  const rest = kobo % 100
  return rest ? `${naira}.${String(rest).padStart(2, '0')}` : String(naira)
}

function IncomeStep({ onSkip, onSaved }: { onSkip: () => void; onSaved: () => void }) {
  const income = useResource(loadIncome)
  if (income.data === undefined && income.loading) {
    return (
      <div role="status" aria-label="Loading your income details">
        <Skeleton className="h-40" />
      </div>
    )
  }
  if (income.error && income.data === undefined) return <ErrorState description="We could not load your income details." onRetry={income.reload} />
  return <IncomeFields saved={income.data ?? null} onSkip={onSkip} onSaved={onSaved} />
}

type IncomeErrors = Partial<Record<'employer' | 'amount' | 'payday', string>>

function IncomeFields({ saved, onSkip, onSaved }: { saved: IncomeSource | null; onSkip: () => void; onSaved: () => void }) {
  const [employer, setEmployer] = useState(saved?.employerName ?? '')
  const [amount, setAmount] = useState(koboToInput(saved?.monthlyAmount ?? null))
  const [payday, setPayday] = useState(saved?.paydayDay ? String(saved.paydayDay) : '')
  const [errors, setErrors] = useState<IncomeErrors>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const amountKobo = nairaToKobo(amount)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const found: IncomeErrors = {
      employer: validateEmployer(employer),
      amount: !amount.trim() ? 'Enter your expected monthly salary.' : amountKobo === null || amountKobo <= 0 ? 'Enter an amount in naira, like 850,000.' : undefined,
      payday: validatePaydayDay(payday),
    }
    setErrors(found)
    if (Object.values(found).some(Boolean) || amountKobo === null) return
    setSaving(true)
    try {
      await incomeApi.save({ employerName: employer.trim(), monthlyAmount: amountKobo, paydayDay: Number(payday) })
      onSaved()
    } catch (caught) {
      setFormError(incomeError(ensureApiError(caught)))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextInput label="Employer" required placeholder="e.g. Talent Nation" value={employer} onChange={(e) => setEmployer(e.target.value)} error={errors.employer} maxLength={130} autoComplete="organization" />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput
          label="Monthly salary amount"
          required
          leading="₦"
          inputMode="decimal"
          placeholder="850,000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
          hint={amountKobo ? formatNaira(amountKobo) : 'Your take-home pay before splits.'}
        />
        <Select
          label="Expected payday (day of month)"
          required
          value={payday}
          onChange={(e) => setPayday(e.target.value)}
          error={errors.payday}
          placeholder="Choose a day"
          options={DAYS}
          hint="Shorter months use their last day."
        />
      </div>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <Button variant="secondary" onClick={onSkip} disabled={saving} className="order-2 sm:order-1">
          Skip
        </Button>
        <Button type="submit" loading={saving} className="order-1 sm:order-2">
          Next
        </Button>
      </div>
    </form>
  )
}
