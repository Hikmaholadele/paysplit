import { ImageUp, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Alert } from '../../../components/ui/States'
import { UploadProgress } from '../../onboarding/components/UploadProgress'
import { formatBytes } from '../../onboarding/validation'
import { profileApi } from '../api'
import { profileImageError } from '../messages'
import { PROFILE_IMAGE_ACCEPT, validateProfileImage } from '../validation'
import { ProfileAvatar } from './ProfileAvatar'

interface Props {
  imageUrl: string | null
  name: string
  /** Shown under the name, e.g. "Tier 2". */
  tier?: string | null
  /** Account ID, Member since: only what the profile returned. */
  details?: { label: string; value: string }[]
  /** Called after the API confirms. `undefined` means the response had no URL and the profile should be reloaded. */
  onChanged: (url: string | null | undefined) => void
}

/**
 * Profile photo: pick, preview, upload with progress, or remove.
 * The chosen file only lives in memory as an object URL until it is
 * uploaded or discarded; nothing is written to browser storage.
 */
export function ProfileImageCard({ imageUrl, name, tier, details = [], onChanged }: Props) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removing, setRemoving] = useState(false)

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const uploading = progress !== null

  function choose(picked: File | undefined) {
    if (inputRef.current) inputRef.current.value = ''
    if (!picked) return
    setNotice(undefined)
    const problem = validateProfileImage(picked)
    if (problem) {
      setFile(null)
      setError(problem)
      return
    }
    setError(undefined)
    setFile(picked)
  }

  async function upload() {
    if (!file) return
    setError(undefined)
    setProgress(0)
    try {
      const url = await profileApi.uploadImage(file, setProgress)
      setFile(null)
      setNotice('Your profile photo has been updated.')
      onChanged(url ?? undefined)
    } catch (caught) {
      setError(profileImageError(ensureApiError(caught)))
    } finally {
      setProgress(null)
    }
  }

  async function remove() {
    setRemoving(true)
    setError(undefined)
    try {
      await profileApi.removeImage()
      setConfirmRemove(false)
      setNotice('Your profile photo has been removed.')
      onChanged(null)
    } catch (caught) {
      setConfirmRemove(false)
      setError(profileImageError(ensureApiError(caught)))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <section aria-label="Profile" className="flex flex-col gap-4 rounded-3xl border border-border bg-gradient-to-b from-brand-soft to-surface p-4">
      <div className="flex items-center gap-4">
        <ProfileAvatar src={previewUrl ?? imageUrl} name={name} className="size-16 text-xl" />
        <div className="min-w-0">
          <h2 className="text-xl break-words text-ink">{name || 'Your profile'}</h2>
          {tier && <p className="text-sm text-muted">{tier}</p>}
        </div>
      </div>

      {details.length > 0 && (
        <dl className="flex flex-col gap-2 text-sm">
          {details.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-3">
              <dt className="text-muted">{item.label}:</dt>
              <dd className="break-all text-right text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={PROFILE_IMAGE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => choose(event.target.files?.[0])}
      />

      {file ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            Preview of <span className="break-all font-medium text-ink">{file.name}</span> ({formatBytes(file.size)}). It is not saved until you upload it.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setFile(null)} disabled={uploading}>
              Cancel
            </Button>
            <Button onClick={upload} loading={uploading}>
              Upload photo
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button variant="outline" fullWidth leftIcon={<ImageUp className="size-4" aria-hidden="true" />} onClick={() => inputRef.current?.click()} disabled={removing}>
            {imageUrl ? 'Change profile photo' : 'Add profile photo'}
          </Button>
          {imageUrl && (
            <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setConfirmRemove(true)}>
              Remove photo
            </Button>
          )}
          <p className="text-center text-xs text-subtle-ink">PNG, JPG or WebP, up to 5 MB.</p>
        </div>
      )}

      {uploading && <UploadProgress percent={progress} label="Uploading your photo" />}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && !error && <Alert tone="success">{notice}</Alert>}

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove your profile photo?"
        description="Your initials will be shown instead. You can add a new photo at any time."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRemove(false)} disabled={removing}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} loading={removing}>
              Remove photo
            </Button>
          </>
        }
      />
    </section>
  )
}
