import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { formatNaira, nairaToKobo } from '../../../utils/money'
import { walletsApi } from '../api'
import { moveFundsError } from '../messages'
import type { Wallet } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  wallet: Wallet
  /** Called only after the backend confirms the move. */
  onMoved: (amount: number) => void
}

/** Two-step "Move to salary account" dialog (POST /wallets/{id}/move). */
export function MoveFundsModal(props: Props) {
  return (
    <Modal open={props.open} onClose={props.onClose} title="Move money to salary account" description={`From ${props.wallet.name}`}>
      {props.open && <MoveFundsForm {...props} />}
    </Modal>
  )
}

function MoveFundsForm({ onClose, wallet, onMoved }: Props) {
  const [input, setInput] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [confirming, setConfirming] = useState<number | null>(null)
  const [moving, setMoving] = useState(false)

  function review(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    const kobo = nairaToKobo(input)
    if (!input.trim()) return setFieldError('Enter an amount.')
    if (kobo === null) return setFieldError('Enter an amount in naira, for example 5000 or 5,000.50.')
    if (kobo <= 0) return setFieldError('The amount must be more than ₦0.')
    if (kobo > wallet.balance) return setFieldError(`You can move up to ${formatNaira(wallet.balance)}, the available balance.`)
    setFieldError(undefined)
    setConfirming(kobo)
  }

  async function confirm() {
    if (confirming === null) return
    setMoving(true)
    setFormError(undefined)
    try {
      await walletsApi.move(wallet.id, confirming)
      onMoved(confirming)
    } catch (error) {
      setFormError(moveFundsError(ensureApiError(error)))
    } finally {
      setMoving(false)
    }
  }

  if (confirming !== null) {
    return (
      <div className="flex flex-col gap-5">
        <dl className="grid gap-3 rounded-card border border-border bg-subtle p-4 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Amount</dt>
            <dd className="text-lg font-semibold text-ink tabular-nums">{formatNaira(confirming)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">From</dt>
            <dd className="font-medium text-ink">{wallet.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">To</dt>
            <dd className="font-medium text-ink">Your salary account</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Wallet balance after</dt>
            <dd className="font-medium text-ink tabular-nums">{formatNaira(wallet.balance - confirming)}</dd>
          </div>
        </dl>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-between">
          <Button variant="secondary" disabled={moving} leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />} onClick={() => setConfirming(null)}>
            Change amount
          </Button>
          <Button loading={moving} onClick={confirm}>
            {moving ? 'Moving…' : `Confirm move of ${formatNaira(confirming)}`}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={review} className="flex flex-col gap-5">
      <p className="text-sm text-muted">
        Available balance: <span className="font-semibold text-ink tabular-nums">{formatNaira(wallet.balance)}</span>
      </p>
      <TextInput
        label="Amount to move"
        required
        leading="₦"
        inputMode="decimal"
        placeholder="e.g. 50,000"
        value={input}
        onChange={(event) => {
          setInput(event.target.value)
          setFieldError(undefined)
        }}
        error={fieldError}
      />
      <Button variant="link" size="sm" className="self-start" onClick={() => setInput((wallet.balance / 100).toFixed(2))}>
        Use full balance
      </Button>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Review move</Button>
      </div>
    </form>
  )
}
