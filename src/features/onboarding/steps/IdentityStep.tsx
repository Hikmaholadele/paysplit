import { Globe, ShieldCheck } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { kycApi } from '../api'
import { FileDropzone } from '../components/FileDropzone'
import { NigeriaIdForm } from '../components/NigeriaIdForm'
import { UploadProgress } from '../components/UploadProgress'
import { documentErrorMessage } from '../messages'
import { usesNigeriaIdentity } from '../normalise'
import type { InternationalDocumentType, KycCountry, NigeriaIdMethod } from '../types'

interface IdentityStepProps {
  /** The country saved in step 1, if known. */
  country: KycCountry | undefined
  attemptsRemaining: number | null
  onVerified: () => void
  /** Shown left of the submit button. */
  previousAction?: ReactNode
}

type Region = 'nigeria' | 'international'

/** Step 2: BVN/NIN for Nigeria, or a passport or driver's licence upload. */
export function IdentityStep({ country, attemptsRemaining, onVerified, previousAction }: IdentityStepProps) {
  // The region follows the saved country. Only if it is unknown does the user choose.
  const [chosenRegion, setChosenRegion] = useState<Region>('nigeria')
  const region: Region = country ? (usesNigeriaIdentity(country) ? 'nigeria' : 'international') : chosenRegion

  return (
    <div className="flex flex-col gap-5">
      {country ? (
        <p className="flex items-start gap-2 text-sm text-muted">
          {region === 'nigeria' ? <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <Globe className="size-4 shrink-0 text-primary" aria-hidden="true" />}
          {region === 'nigeria'
            ? 'As you live in Nigeria, we verify your identity with your BVN or NIN.'
            : `As you live in ${country.name}, we verify your identity with a passport or driver's licence.`}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-label">Where was your ID issued?</span>
          <Tabs
            items={[
              { value: 'nigeria', label: 'Nigeria (BVN or NIN)' },
              { value: 'international', label: 'Another country' },
            ]}
            value={chosenRegion}
            onChange={setChosenRegion}
            label="Where was your ID issued?"
          />
        </div>
      )}

      {attemptsRemaining !== null && (
        <p className="text-sm text-muted" aria-live="polite">
          {attemptsRemaining === 1 ? '1 verification attempt left today.' : `${attemptsRemaining} verification attempts left today.`}
        </p>
      )}

      {region === 'nigeria' ? (
        <NigeriaIdForm
          methods={country?.methods.filter((m): m is NigeriaIdMethod => m === 'bvn' || m === 'nin')}
          submitLabel="Verify identity"
          secondaryAction={previousAction}
          onSubmit={async (body) => {
            await kycApi.verifyNigeria(body)
            onVerified()
          }}
        />
      ) : (
        <InternationalIdForm
          methods={country?.methods}
          onVerified={onVerified}
          previousAction={previousAction}
        />
      )}
    </div>
  )
}

const DOCUMENTS: Array<{ value: InternationalDocumentType; label: string }> = [
  { value: 'passport', label: 'Passport' },
  { value: 'drivers_license', label: "Driver's licence" },
]

function InternationalIdForm({
  methods,
  onVerified,
  previousAction,
}: {
  methods?: string[]
  onVerified: () => void
  previousAction?: ReactNode
}) {
  const panelId = useId()
  const available = DOCUMENTS.filter((d) => !methods?.length || methods.includes(d.value))
  const [documentType, setDocumentType] = useState<InternationalDocumentType>(available[0]?.value ?? 'passport')
  const [front, setFront] = useState<File | null>(null)
  const [back, setBack] = useState<File | null>(null)
  const [frontError, setFrontError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [progress, setProgress] = useState<number | null>(null)
  const isLicence = documentType === 'drivers_license'
  const docName = isLicence ? "driver's licence" : 'passport'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(undefined)
    if (!front) {
      setFrontError(isLicence ? "Upload the front of your driver's licence." : 'Upload the photo page of your passport.')
      return
    }
    setProgress(0)
    try {
      await kycApi.verifyInternational({ documentType, front, back: isLicence ? back : null }, setProgress)
      setFront(null)
      setBack(null)
      onVerified()
    } catch (error) {
      setFormError(documentErrorMessage(ensureApiError(error)))
    } finally {
      setProgress(null)
    }
  }

  const busy = progress !== null

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      {available.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-label" id={`${panelId}-label`}>
            Document type
          </span>
          <Tabs
            items={available}
            value={documentType}
            onChange={(next) => {
              setDocumentType(next)
              setFront(null)
              setBack(null)
              setFrontError(undefined)
              setFormError(undefined)
            }}
            label="Document type"
            controls={panelId}
          />
        </div>
      )}

      <div id={panelId} role={available.length > 1 ? 'tabpanel' : undefined} aria-labelledby={available.length > 1 ? `${panelId}-label` : undefined} className="flex flex-col gap-5">
        <FileDropzone
          label={isLicence ? "Front of driver's licence" : 'Passport photo page'}
          hint="Place the document on a dark surface. All four corners, your photo and the text must be sharp and readable, with no glare."
          required
          value={front}
          onChange={(file) => {
            setFront(file)
            setFrontError(undefined)
          }}
          error={frontError}
          disabled={busy}
        />
        {isLicence && (
          <FileDropzone
            label="Back of driver's licence (optional)"
            hint="Add the back if it has an address or other details."
            value={back}
            onChange={setBack}
            disabled={busy}
          />
        )}
        <p className="text-sm text-muted">
          Your {docName} images are sent once, securely, to verify your identity. They are not saved on this device.
        </p>
      </div>

      {busy && <UploadProgress percent={progress} label={`Uploading your ${docName}`} />}
      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
        {previousAction ?? <span />}
        <Button type="submit" size="lg" loading={busy}>
          {busy ? 'Verifying…' : 'Submit document'}
        </Button>
      </div>
    </form>
  )
}
