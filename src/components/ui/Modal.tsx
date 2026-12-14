import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { IconButton } from './IconButton'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  /** Buttons shown in the footer, e.g. Cancel and Confirm. */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Centre the title, as in the designs' onboarding dialogs. */
  centered?: boolean
  /** Shown before the title, e.g. an avatar. */
  leading?: ReactNode
  /** "right" slides in as a side panel, as in the Web Design transaction details. */
  placement?: 'center' | 'right'
  /** Artwork above the title, e.g. the success badge. */
  hero?: ReactNode
  children?: ReactNode
}

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }

/**
 * Accessible dialog built on the native <dialog> element: focus moves into
 * it, focus is trapped, Escape closes it and focus returns to the opener.
 */
export function Modal({ open, onClose, title, description, footer, size = 'md', centered = false, leading, placement = 'center', hero, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> element itself.
        if (event.target === ref.current) onClose()
      }}
      className={cn(
        'border border-border bg-surface p-0 text-ink backdrop:bg-black/60',
        placement === 'right'
          ? 'my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-md rounded-l-panel'
          : cn('m-auto w-[calc(100%-2rem)] rounded-panel', sizes[size]),
      )}
    >
      {hero}
      <div className={cn('flex items-start gap-4 px-5 pt-5 sm:px-6 sm:pt-6', centered && 'bg-gradient-to-b from-subtle to-surface', !!leading && 'items-center')}>
        {leading}
        <div className={cn('flex-1', centered && 'pl-8 text-center')}>
          <h2 id={titleId} className={cn('font-semibold', centered ? 'text-xl sm:text-2xl' : 'text-lg')}>
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-1 text-sm text-muted">
              {description}
            </p>
          )}
        </div>
        <IconButton label="Close" icon={<X className="size-5" aria-hidden="true" />} onClick={onClose} className="-mr-2 -mt-2" />
      </div>
      {children && <div className="px-5 py-4 sm:px-6">{children}</div>}
      {footer && (
        <div className="flex flex-col-reverse gap-3 border-t border-border px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          {footer}
        </div>
      )}
    </dialog>
  )
}
