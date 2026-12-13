import { useEffect } from 'react'
import { Section } from '../../../components/ui/Card'
import { ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { useAuth } from '../../auth/authContext'
import { formatDate } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { kycApi } from '../../onboarding/api'
import { profileApi } from '../api'
import { setShellAvatar } from '../avatarStore'
import { PersonalDetailsForm } from '../components/PersonalDetailsForm'
import { ProfileImageCard } from '../components/ProfileImageCard'
import type { Profile } from '../types'

const loadProfile = () => profileApi.get()
const loadKyc = () => kycApi.status()

/** Names lock once KYC is approved: use the profile's own flag, else the KYC status. */
function namesLocked(profile: Profile, kycApproved: boolean): boolean {
  if (profile.namesLocked !== null) return profile.namesLocked
  if (profile.kycStatus) return profile.kycStatus.toLowerCase() === 'approved'
  return kycApproved
}

export function ProfileSettingsPage() {
  useDocumentTitle('Profile settings')
  const { refresh } = useAuth()
  const profile = useResource(loadProfile)
  const kyc = useResource(loadKyc)
  const data = profile.data

  useEffect(() => {
    if (data) setShellAvatar(data.profileImageUrl)
  }, [data])

  if (!data) {
    if (profile.loading || kyc.loading) {
      return (
        <div className="flex flex-col gap-6" role="status" aria-label="Loading your profile">
          <Skeleton className="h-40 rounded-card" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      )
    }
    return (
      <Section title="Profile">
        <ErrorState description="We could not load your profile." onRetry={profile.reload} />
      </Section>
    )
  }
  // Wait for the KYC check before showing editable names, so they never flash as editable.
  if (data.namesLocked === null && !data.kycStatus && kyc.loading) {
    return <Skeleton className="h-80 rounded-card" />
  }

  const name = [data.firstName, data.lastName].filter(Boolean).join(' ')

  async function reloadProfile() {
    try {
      profile.setData(await profileApi.get())
    } catch {
      // The change was saved; a stale copy is shown until the next visit.
    }
    refresh().catch(() => undefined)
  }

  const onImageChanged = (url: string | null | undefined) => {
    if (url === undefined) {
      void reloadProfile()
      return
    }
    profile.setData({ ...data, profileImageUrl: url })
  }

  const details = [
    { label: 'Account ID', value: data.accountId },
    { label: 'Member since', value: data.memberSince ? formatDate(data.memberSince) : null },
    { label: 'Tier', value: data.tier ? humanise(data.tier) : null },
  ].filter((item): item is { label: string; value: string } => Boolean(item.value))

  return (
    <div className="flex flex-col gap-6">
      <ProfileImageCard imageUrl={data.profileImageUrl} name={name} onChanged={onImageChanged} />
      <PersonalDetailsForm profile={data} namesLocked={namesLocked(data, kyc.data?.overall === 'approved')} onSaved={reloadProfile} />
      {details.length > 0 && (
        <Section title="Account">
          <dl className="grid gap-4 sm:grid-cols-3">
            {details.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-muted">{item.label}</dt>
                <dd className="mt-1 break-all font-medium text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
    </div>
  )
}
