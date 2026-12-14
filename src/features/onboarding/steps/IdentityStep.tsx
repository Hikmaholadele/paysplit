import { Globe, ShieldCheck } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { cn } from '../../../utils/cn'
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

/**
 * Step 2: BVN/NIN for Nigeria, or a passport or driver's licence upload.
 * The region cards follow the Figma "Select Verification Region" frame. The
 * region still follows the country saved in step 1: the other card is then
 * shown but disabled, with the reason. Only if the country is unknown does
 * the user choose.
 */
export function IdentityStep({ country, attemptsRemaining, onVerified, previousAction }: IdentityStepProps) {
  const [chosenRegion, setChosenRegion] = useState<Region>('nigeria')
  const region: Region = country ? (usesNigeriaIdentity(country) ? 'nigeria' : 'international') : chosenRegion
  const name = useId()

  return (
    <div className="flex flex-col gap-6">
      <fieldset aria-describedby={country ? `${name}-why` : undefined}>
        <legend className="sr-only">Verification region</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ['nigeria', 'Nigeria Identity', 'BVN + NIN'],
            ['international', 'International ID', "Passport / Driver's Licence"],
          ] as const).map(([value, title, detail]) => {
            const locked = !!country && value !== region
            return (
              <label
                key={value}
                className={cn(
                  'relative flex items-center gap-3 rounded-control border px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-primary',
                  region === value ? 'border-ink' : 'border-border',
                  locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                )}
              >
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block text-ink">{title}</span>
                  <span className="block text-muted">{detail}</span>
                </span>
                <input
                  type="radio"
                  name={name}
                  value={value}
                  checked={region === value}
                  disabled={locked}
                  onChange={() => setChosenRegion(value)}
                  className="size-5 shrink-0 accent-ink"
                />
              </label>
            )
          })}
        </div>
        {country && (
          <p id={`${name}-why`} className="mt-2 flex items-start gap-2 text-sm text-muted">
            {region === 'nigeria' ? <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <Globe className="size-4 shrink-0 text-primary" aria-hidden="true" />}
            {region === 'nigeria'
              ? 'As you live in Nigeria, we verify your identity with your BVN or NIN.'
              : `As you live in ${country.name}, we verify your identity with a passport or driver's licence.`}
          </p>
        )}
      </fieldset>

      {attemptsRemaining !== null && (
        <p className="text-sm text-muted" aria-live="polite">
          {attemptsRemaining === 1 ? '1 verification attempt left today.' : `${attemptsRemaining} verification attempts left today.`}
        </p>
      )}

      {region === 'nigeria' ? (
        <NigeriaIdForm
          methods={country?.methods.filter((m): m is NigeriaIdMethod => m === 'bvn' || m === 'nin')}
          submitLabel={(method) => (method === 'nin' ? 'Verify NIN' : 'Verify BVN')}
          secondaryAction={previousAction}
          onSubmit={async (body) => {
            await kycApi.verifyNigeria(body)
            onVerified()
          }}
        />
      ) : (
        <InternationalIdForm methods={country?.methods} onVerified={onVerified} previousAction={previousAction} />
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

      {previousAction ? (
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
          {previousAction}
          <Button type="submit" size="lg" loading={busy}>
            {busy ? 'Verifying…' : 'Submit for verification'}
          </Button>
        </div>
      ) : (
        <Button type="submit" size="lg" fullWidth loading={busy} className="mt-4">
          {busy ? 'Verifying…' : 'Submit for verification'}
        </Button>
      )}
    </form>
  )
}
