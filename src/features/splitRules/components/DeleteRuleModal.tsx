import { useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { splitRulesApi } from '../api'
import { isRulePaused } from '../format'
import { deleteRuleError } from '../messages'
import type { SplitRule } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  rule: SplitRule
  /** Called only after the backend confirms the deletion. */
  onDeleted: () => void
  /** Offered as a reversible alternative when the rule is active. */
  onPauseInstead?: () => void
}

/** Delete confirmation (DELETE /split-rules/{id}). */
export function DeleteRuleModal({ open, onClose, rule, onDeleted, onPauseInstead }: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string>()

  async function handleDelete() {
    setDeleting(true)
    setError(undefined)
    try {
      await splitRulesApi.remove(rule.id)
      onDeleted()
    } catch (err) {
      setError(deleteRuleError(ensureApiError(err)))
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
      title={`Delete "${rule.name}"?`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete rule
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm text-muted">
        <p>
          Future salary splits will no longer send money to {rule.destinationName ? <strong className="text-ink">{rule.destinationName}</strong> : 'this destination'}. This
          cannot be undone.
        </p>
        {onPauseInstead && !isRulePaused(rule) && (
          <p>
            Only want to stop it for a while?{' '}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={onPauseInstead}>
              Pause it instead
            </button>
            .
          </p>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  )
}
