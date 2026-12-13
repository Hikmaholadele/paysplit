import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Section } from '../../../components/ui/Card'
import { Select } from '../../../components/ui/Select'
import { Alert, ErrorState, Skeleton } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { formatNaira, nairaToKobo } from '../../../utils/money'
import { dashboardApi } from '../../dashboard/api'
import type { IncomeSource } from '../../dashboard/types'
import { incomeApi } from '../api'
import { incomeError } from '../messages'
import { validateEmployer, validatePaydayDay } from '../validation'

const loadIncome = () => dashboardApi.income()

const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))

function koboToInput(kobo: number | null): string {
  if (kobo === null) return ''
  const naira = Math.floor(kobo / 100)
  const rest = kobo % 100
  return rest ? `${naira}.${String(rest).padStart(2, '0')}` : String(naira)
}

/** Salary income source (GET / PUT /setup/income): employer, expected monthly salary and payday. */
export function IncomeSettingsPage() {
  useDocumentTitle('Salary income')
  const income = useResource(loadIncome)

  return (
    <Section title="Salary income" description="Your employer, expected monthly salary and usual payday.">
      {income.data === undefined && income.loading ? (
        <div role="status" aria-label="Loading your income details">
          <Skeleton className="h-64" />
        </div>
      ) : income.error && income.data === undefined ? (
        <ErrorState description="We could not load your income details." onRetry={income.reload} />
      ) : (
        <IncomeForm saved={income.data ?? null} onSaved={(next) => income.setData(next)} />
      )}
    </Section>
  )
}

type Errors = Partial<Record<'employer' | 'amount' | 'payday', string>>

function IncomeForm({ saved, onSaved }: { saved: IncomeSource | null; onSaved: (income: IncomeSource | null) => void }) {
  const [employer, setEmployer] = useState(saved?.employerName ?? '')
  const [amount, setAmount] = useState(koboToInput(saved?.monthlyAmount ?? null))
  const [payday, setPayday] = useState(saved?.paydayDay ? String(saved.paydayDay) : '')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [saving, setSaving] = useState(false)

  const amountKobo = nairaToKobo(amount)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setNotice(undefined)
    setFormError(undefined)
    const found: Errors = {
      employer: validateEmployer(employer),
      amount: !amount.trim() ? 'Enter your expected monthly salary.' : amountKobo === null || amountKobo <= 0 ? 'Enter an amount in naira, like 850,000.' : undefined,
      payday: validatePaydayDay(payday),
    }
    setErrors(found)
    if (Object.values(found).some(Boolean) || amountKobo === null) return

    setSaving(true)
    try {
      await incomeApi.save({ employerName: employer.trim(), monthlyAmount: amountKobo, paydayDay: Number(payday) })
      // Show what the server now holds; fall back to what it accepted.
      const fresh = await dashboardApi.income().catch(() => null)
      onSaved(fresh ?? { employerName: employer.trim(), monthlyAmount: amountKobo, paydayDay: Number(payday), nextPayday: null })
      setNotice('Your income details have been saved.')
    } catch (caught) {
      setFormError(incomeError(ensureApiError(caught)))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-5">
      {!saved && (
        <Alert tone="info" title="No income source yet">
          Add your income so PaySplit knows what salary to expect. Your split rules are checked against this monthly amount.
        </Alert>
      )}
      <TextInput
        label="Employer"
        required
        value={employer}
        onChange={(event) => setEmployer(event.target.value)}
        error={errors.employer}
        maxLength={130}
        autoComplete="organization"
      />
      <TextInput
        label="Expected monthly salary"
        required
        leading="₦"
        inputMode="decimal"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        error={errors.amount}
        hint={amountKobo ? formatNaira(amountKobo) : 'Your take-home pay before splits.'}
      />
      <Select
        label="Usual payday"
        required
        value={payday}
        onChange={(event) => setPayday(event.target.value)}
        error={errors.payday}
        hint="Day of the month. If you choose 31, shorter months use their last day."
        placeholder="Choose a day"
        options={DAYS}
      />
      <p className="text-sm text-muted">This is an estimate used for planning. Splits run only after PaySplit confirms a real salary credit.</p>

      {formError && <Alert tone="error">{formError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div>
        <Button type="submit" loading={saving}>
          Save income
        </Button>
      </div>
    </form>
  )
}
