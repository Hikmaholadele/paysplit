import { useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { formatNaira } from '../../../utils/money'
import { walletsApi } from '../api'
import { deleteWalletError } from '../messages'
import type { Wallet } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  wallet: Wallet
  /** Called only after the backend confirms the deletion. */
  onDeleted: () => void
  onMoveFunds: () => void
  canMove: boolean
}

/** Delete confirmation (DELETE /wallets/{id}). */
export function DeleteWalletModal({ open, onClose, wallet, onDeleted, onMoveFunds, canMove }: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string>()
  const hasBalance = wallet.balance > 0

  async function handleDelete() {
    setDeleting(true)
    setError(undefined)
    try {
      await walletsApi.remove(wallet.id)
      onDeleted()
    } catch (err) {
      setError(deleteWalletError(ensureApiError(err)))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setError(undefined)
        onClose()
      }}
      title={`Delete ${wallet.name}?`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          {hasBalance ? (
            canMove && (
              <Button
                onClick={() => {
                  onClose()
                  onMoveFunds()
                }}
              >
                Move funds first
              </Button>
            )
          ) : (
            <Button variant="danger" loading={deleting} onClick={handleDelete}>
              Delete wallet
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm text-muted">
        {hasBalance ? (
          <Alert tone="warning" title="This wallet is not empty">
            It holds {formatNaira(wallet.balance)}. Only empty wallets can be deleted. Move the full balance back to your salary
            account first.
          </Alert>
        ) : (
          <p>Only empty wallets can be deleted. This cannot be undone.</p>
        )}
        <p>
          {wallet.rule
            ? `Its split rule${wallet.rule.name ? `, "${wallet.rule.name}",` : ''} will be deleted too, so future salaries will no longer be allocated to it.`
            : 'Any split rule that sends money to this wallet will be deleted too.'}
        </p>
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  )
}
