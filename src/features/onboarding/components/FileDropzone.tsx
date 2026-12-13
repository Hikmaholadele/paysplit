import { CircleAlert, ImageUp, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'
import { ACCEPTED_IMAGE_TYPES, formatBytes, validateImageFile } from '../validation'

interface FileDropzoneProps {
  label: string
  /** Shown under the label, e.g. what the photo must show. */
  hint?: string
  value: File | null
  onChange: (file: File | null) => void
  /** Error from the parent form, e.g. "Upload the front of your passport". */
  error?: string
  required?: boolean
  disabled?: boolean
}

/**
 * Image picker with drag and drop, a preview, and PNG/JPG and 2 MB checks.
 * On phones the native picker offers the camera or the photo library.
 * The image only lives in memory as an object URL, revoked on change.
 */
export function FileDropzone({ label, hint, value, onChange, error, required, disabled }: FileDropzoneProps) {
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const inputRef = useRef<HTMLInputElement>(null)
  const [localError, setLocalError] = useState<string>()
  const [dragging, setDragging] = useState(false)

  const previewUrl = useMemo(() => (value ? URL.createObjectURL(value) : null), [value])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function accept(file: File | undefined) {
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) {
      setLocalError(problem)
      return
    }
    setLocalError(undefined)
    onChange(file)
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    accept(event.dataTransfer.files[0])
  }

  const shownError = localError ?? error
  const describedBy = [shownError ? errorId : null, hintId].filter(Boolean).join(' ')

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${inputId}-label`} className="text-sm font-medium text-label">
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {' '}*
          </span>
        )}
      </span>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        className="sr-only"
        aria-labelledby={`${inputId}-label`}
        aria-describedby={describedBy}
        aria-invalid={shownError ? true : undefined}
        aria-required={required || undefined}
        disabled={disabled}
        tabIndex={value ? -1 : undefined}
        onChange={(event) => {
          accept(event.target.files?.[0])
          // Allow choosing the same file again after removing it.
          event.target.value = ''
        }}
      />

      {value && previewUrl ? (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-subtle p-3 sm:flex-row sm:items-center">
          <img
            src={previewUrl}
            alt={`Preview of ${label.toLowerCase()}`}
            className="h-40 w-full rounded-control border border-border bg-surface object-contain sm:h-24 sm:w-36"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{value.name}</p>
            <p className="text-sm text-muted">{formatBytes(value.size)}</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="size-4" aria-hidden="true" />}
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
              aria-label={`Replace ${label.toLowerCase()}`}
            >
              Replace
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
              onClick={() => {
                setLocalError(undefined)
                onChange(null)
              }}
              disabled={disabled}
              aria-label={`Remove ${label.toLowerCase()}`}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center transition-colors',
            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
            dragging ? 'border-primary bg-primary-soft' : shownError ? 'border-danger bg-danger-soft/40' : 'border-border-strong bg-surface hover:bg-subtle',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
            <ImageUp className="size-5" />
          </span>
          <span className="text-sm text-ink">
            <span className="font-medium text-primary">Choose a file</span>
            <span className="hidden sm:inline"> or drag and drop it here</span>
          </span>
          <span className="text-xs text-subtle-ink">PNG or JPG, up to 2 MB</span>
        </label>
      )}

      {shownError && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {shownError}
        </p>
      )}
      <p id={hintId} className="text-sm text-subtle-ink">
        {hint ?? 'PNG or JPG, up to 2 MB.'}
      </p>
    </div>
  )
}
