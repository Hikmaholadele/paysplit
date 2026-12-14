import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Modal } from './Modal'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  message: ReactNode
  /** Footer buttons, e.g. Close and Go Home. */
  actions: ReactNode
}

/**
 * Confirmation shown only after the API confirmed an action, styled as the
 * designs' success dialogs ("Split Rule Created", "Identity Approved"):
 * a light burst behind a round check badge.
 */
export function SuccessModal({ open, onClose, title, message, actions }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={message}
      size="sm"
      centered
      hero={
        <div
          aria-hidden="true"
          className="grid place-items-center pt-8"
          style={{ backgroundImage: 'repeating-conic-gradient(from 0deg at 50% 70%, #f5f5f5 0 8deg, #fff 8deg 16deg)' }}
        >
          <span className="grid size-20 place-items-center rounded-full bg-gradient-to-b from-blue-500 to-blue-850 text-white shadow-lg ring-4 ring-white">
            <Check className="size-10" strokeWidth={3} />
          </span>
        </div>
      }
      footer={<div className="grid w-full grid-cols-2 gap-3">{actions}</div>}
    />
  )
}
