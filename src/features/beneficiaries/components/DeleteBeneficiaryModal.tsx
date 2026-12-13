import { useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { beneficiariesApi } from '../api'
import { isPaused } from '../format'
import { deleteBeneficiaryError } from '../messages'
import type { Beneficiary } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  beneficiary: Beneficiary
  /** Called only after the backend confirms the deletion. */
  onDeleted: () => void
  /** Offered as a gentler alternative when the beneficiary is active. */
  onPauseInstead?: () => void
}

/** Delete confirmation (DELETE /beneficiaries/{id}). Swagger: its split rule is deleted too. */
export function DeleteBeneficiaryModal({ open, onClose, beneficiary, onDeleted, onPauseInstead }: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string>()

  async function handleDelete() {
    setDeleting(true)
    setError(undefined)
    try {
      await beneficiariesApi.remove(beneficiary.id)
      onDeleted()
    } catch (err) {
      setError(deleteBeneficiaryError(ensureApiError(err)))
    } finally {
      setDeleting(false)
    }
  }

  const close = () => {
    setError(undefined)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={`Delete ${beneficiary.name}?`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete beneficiary
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm text-muted">
        <p>
          {beneficiary.rule
            ? `Its split rule${beneficiary.rule.name ? `, "${beneficiary.rule.name}",` : ''} will be deleted too, so future salaries will no longer be sent to this account.`
            : 'Any split rule that sends money to this beneficiary will be deleted too, so future salaries will no longer be sent to this account.'}
        </p>
        <p>This cannot be undone. To send to this account again you will need to add it again.</p>
        {onPauseInstead && !isPaused(beneficiary) && (
          <p>
            Want to stop sending money for a while?{' '}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={onPauseInstead}>
              Pause it instead
            </button>
            . Paused beneficiaries are skipped by your splits.
          </p>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  )
}
