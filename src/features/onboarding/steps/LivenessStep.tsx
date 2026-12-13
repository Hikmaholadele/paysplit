import { Camera, Glasses, ImageUp, Lightbulb, RotateCcw, ScanFace, Sun } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { kycApi } from '../api'
import { FileDropzone } from '../components/FileDropzone'
import { UploadProgress } from '../components/UploadProgress'
import { classifyLivenessError, livenessErrorMessage } from '../messages'
import { MAX_UPLOAD_BYTES } from '../validation'

type Phase = 'intro' | 'camera' | 'upload' | 'review'

interface LivenessStepProps {
  /** Called after the backend accepts the selfie (HTTP 200). */
  onSubmitted: () => void
  /** Called when the backend says the identity step is not done (409). */
  onIdentityIncomplete: () => void
}

const TIPS: Array<{ icon: ReactNode; text: string }> = [
  { icon: <Sun className="size-4" />, text: 'Find good, even light. Avoid a bright window behind you.' },
  { icon: <ScanFace className="size-4" />, text: 'Look straight at the camera with your whole face in the frame.' },
  { icon: <Glasses className="size-4" />, text: 'Remove sunglasses, hats and face coverings.' },
  { icon: <Lightbulb className="size-4" />, text: 'Take a new photo now. Photos of a screen or a printed picture will fail.' },
]

/** Draws the current video frame to a JPEG under the upload limit. */
async function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.9, 0.8, 0.7, 0.6, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob
  }
  throw new Error('Photo too large')
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera access was blocked. Allow camera access for this site in your browser settings, or upload a photo instead.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'We could not find a camera on this device. Upload a photo instead.'
  }
  if (name === 'NotReadableError') return 'Your camera is being used by another app. Close it and try again, or upload a photo.'
  return 'We could not start your camera. Upload a photo instead.'
}

/** Step 3: selfie for the liveness and face-match check (POST /kyc/liveness). */
export function LivenessStep({ onSubmitted, onIdentityIncomplete }: LivenessStepProps) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string>()
  const [starting, setStarting] = useState(false)
  const [selfie, setSelfie] = useState<Blob | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [failure, setFailure] = useState<{ title: string; message: string }>()
  const videoRef = useRef<HTMLVideoElement>(null)
  const cameraSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  const stopCamera = useCallback(() => {
    setStream((current) => {
      current?.getTracks().forEach((track) => track.stop())
      return null
    })
  }, [])

  // Attach the stream once the <video> is on screen; stop it when leaving.
  useEffect(() => {
    const video = videoRef.current
    if (video && stream) {
      video.srcObject = stream
      void video.play().catch(() => undefined)
    }
  }, [stream, phase])
  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream])

  const previewUrl = useMemo(() => (selfie ? URL.createObjectURL(selfie) : null), [selfie])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  async function startCamera() {
    setCameraError(undefined)
    setFailure(undefined)
    setStarting(true)
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      setStream(media)
      setPhase('camera')
    } catch (error) {
      setCameraError(cameraErrorMessage(error))
    } finally {
      setStarting(false)
    }
  }

  async function takeShot() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    try {
      const blob = await captureFrame(video)
      setSelfie(blob)
      stopCamera()
      setPhase('review')
    } catch {
      setCameraError('We could not take the photo. Try again or upload a photo instead.')
    }
  }

  function restart() {
    stopCamera()
    setSelfie(null)
    setUploadFile(null)
    setPhase('intro')
  }

  async function submit() {
    if (!selfie) return
    setFailure(undefined)
    setProgress(0)
    try {
      await kycApi.submitLiveness(selfie, setProgress)
      setSelfie(null)
      onSubmitted()
    } catch (error) {
      const apiError = ensureApiError(error)
      if (classifyLivenessError(apiError) === 'identity_incomplete') {
        setSelfie(null)
        onIdentityIncomplete()
        return
      }
      setFailure(livenessErrorMessage(apiError))
      // A failed check needs a new photo.
      if (apiError.status === 422) {
        setSelfie(null)
        setPhase('intro')
      }
    } finally {
      setProgress(null)
    }
  }

  const busy = progress !== null

  return (
    <div className="flex flex-col gap-5">
      {failure && (
        <Alert tone="error" title={failure.title}>
          {failure.message}
        </Alert>
      )}

      {phase === 'intro' && (
        <>
          <p className="text-sm text-muted">
            We compare a live photo of you with your identity record, to make sure it is really you. It takes less than a
            minute.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {TIPS.map((tip) => (
              <li key={tip.text} className="flex gap-3 rounded-card border border-border p-3 text-sm text-ink">
                <span className="mt-0.5 text-primary" aria-hidden="true">
                  {tip.icon}
                </span>
                {tip.text}
              </li>
            ))}
          </ul>
          {cameraError && <Alert tone="warning">{cameraError}</Alert>}
          <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              size="lg"
              leftIcon={<ImageUp className="size-4" aria-hidden="true" />}
              onClick={() => {
                setFailure(undefined)
                setPhase('upload')
              }}
            >
              Upload a photo
            </Button>
            {cameraSupported && (
              <Button size="lg" loading={starting} leftIcon={<Camera className="size-4" aria-hidden="true" />} onClick={startCamera}>
                Open camera
              </Button>
            )}
          </div>
        </>
      )}

      {phase === 'camera' && (
        <>
          <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-panel bg-ink sm:aspect-[4/3] sm:max-w-md">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label="Camera preview"
              className="size-full -scale-x-100 object-cover"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[18%] inset-y-[12%] rounded-[50%] border-4 border-white/80"
            />
          </div>
          <p className="text-center text-sm text-muted" role="status">
            Position your face inside the oval, then take the shot.
          </p>
          {cameraError && <Alert tone="warning">{cameraError}</Alert>}
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
            <Button variant="secondary" size="lg" onClick={restart}>
              Cancel
            </Button>
            <Button size="lg" leftIcon={<Camera className="size-4" aria-hidden="true" />} onClick={takeShot}>
              Take shot
            </Button>
          </div>
        </>
      )}

      {phase === 'upload' && (
        <>
          <FileDropzone
            label="Selfie photo"
            hint="A clear, recent photo of your face only, looking at the camera. PNG or JPG, up to 2 MB."
            required
            value={uploadFile}
            onChange={setUploadFile}
          />
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
            <Button variant="secondary" size="lg" onClick={restart}>
              Back
            </Button>
            <Button
              size="lg"
              disabled={!uploadFile}
              onClick={() => {
                setSelfie(uploadFile)
                setUploadFile(null)
                setPhase('review')
              }}
            >
              Use this photo
            </Button>
          </div>
        </>
      )}

      {phase === 'review' && previewUrl && (
        <>
          <img
            src={previewUrl}
            alt="Your selfie, ready to submit"
            className="mx-auto max-h-80 w-full max-w-sm rounded-panel border border-border object-contain"
          />
          <p className="text-center text-sm text-muted">Check that your face is clear and fully visible.</p>
          {busy && <UploadProgress percent={progress} label="Uploading your selfie" />}
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
            <Button
              variant="secondary"
              size="lg"
              disabled={busy}
              leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
              onClick={restart}
            >
              Retake
            </Button>
            <Button size="lg" loading={busy} onClick={submit}>
              {busy ? 'Verifying…' : 'Submit selfie'}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
