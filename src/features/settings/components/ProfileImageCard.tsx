import { ImageUp, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Section } from '../../../components/ui/Card'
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
  /** Called after the API confirms. `undefined` means the response had no URL and the profile should be reloaded. */
  onChanged: (url: string | null | undefined) => void
}

/**
 * Profile photo: pick, preview, upload with progress, or remove.
 * The chosen file only lives in memory as an object URL until it is
 * uploaded or discarded; nothing is written to browser storage.
 */
export function ProfileImageCard({ imageUrl, name, onChanged }: Props) {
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
    <Section title="Profile photo" description="PNG, JPG or WebP, up to 5 MB.">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <ProfileAvatar src={previewUrl ?? imageUrl} name={name} className="size-24 text-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {file ? (
            <p className="text-sm text-muted">
              Preview of <span className="break-all font-medium text-ink">{file.name}</span> ({formatBytes(file.size)}). It is not saved until you upload it.
            </p>
          ) : (
            <p className="text-sm text-muted">{imageUrl ? 'This photo is shown on your account.' : 'You have not added a photo yet.'}</p>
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

          <div className="flex flex-wrap gap-2">
            {file ? (
              <>
                <Button onClick={upload} loading={uploading}>
                  Upload photo
                </Button>
                <Button variant="secondary" onClick={() => setFile(null)} disabled={uploading}>
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  leftIcon={<ImageUp className="size-4" aria-hidden="true" />}
                  onClick={() => inputRef.current?.click()}
                  disabled={removing}
                >
                  {imageUrl ? 'Change photo' : 'Choose photo'}
                </Button>
                {imageUrl && (
                  <Button variant="ghost" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setConfirmRemove(true)}>
                    Remove photo
                  </Button>
                )}
              </>
            )}
          </div>

          {uploading && <UploadProgress percent={progress} label="Uploading your photo" />}
          {error && <Alert tone="error">{error}</Alert>}
          {notice && !error && <Alert tone="success">{notice}</Alert>}
        </div>
      </div>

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
    </Section>
  )
}
