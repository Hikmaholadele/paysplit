import { ChevronRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { PageHeader } from '../../../components/PageHeader'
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
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { IncomeSettingsPage } from './IncomeSettingsPage'
import { NotificationSettingsPage } from './NotificationSettingsPage'
import { AccountDetails } from '../../auth/components/AccountMenu'
import { walletsApi } from '../../wallets/api'
import { swatch } from '../../wallets/colours'
import { WalletIcon } from '../../wallets/components/WalletIcon'
import { formatNaira } from '../../../utils/money'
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

/**
 * Web Design "Profile & Setting": one page with the profile summary,
 * salary account and wallets on the left, and personal details, salary
 * income, notifications and security on the right. The old section URLs
 * (/settings/profile, /income, /notifications, /security) still work and
 * scroll to their section.
 */
export function ProfileSettingsPage() {
  useDocumentTitle('Profile & Setting')
  const { refresh } = useAuth()
  const { pathname } = useLocation()
  const profile = useResource(loadProfile)
  const kyc = useResource(loadKyc)
  const data = profile.data
  const section = pathname.split('/')[2] ?? 'profile'

  useEffect(() => {
    if (data) setShellAvatar(data.profileImageUrl)
  }, [data])

  // Deep links (/settings/income etc.) scroll to their section and move focus there.
  // Sections above load their data after this runs and change height, so the
  // scroll is repeated while the layout settles, until the visitor scrolls,
  // taps or types themselves, or 4 seconds pass.
  useEffect(() => {
    if (section === 'profile') return
    const target = document.getElementById(`settings-${section}`)
    if (!target) return
    const align = () => target.scrollIntoView({ block: 'start' })
    align()
    target.focus({ preventScroll: true })
    let settled = false
    const stop = () => {
      if (settled) return
      settled = true
      observer.disconnect()
      window.clearTimeout(timer)
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.removeEventListener(type, stop)
    }
    const observer = new ResizeObserver(() => {
      if (!settled) align()
    })
    observer.observe(document.body)
    const timer = window.setTimeout(stop, 4000)
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.addEventListener(type, stop, { passive: true })
    return stop
  }, [section])

  async function reloadProfile() {
    try {
      profile.setData(await profileApi.get())
    } catch {
      // The change was saved; a stale copy is shown until the next visit.
    }
    refresh().catch(() => undefined)
  }

  const name = data ? [data.firstName, data.lastName].filter(Boolean).join(' ') : ''
  const details = data
    ? [
        { label: 'Account ID', value: data.accountId },
        { label: 'Member since', value: data.memberSince ? formatDate(data.memberSince) : null },
      ].filter((item): item is { label: string; value: string } => Boolean(item.value))
    : []
  const tier = data?.tier ? (/^\d+$/.test(data.tier) ? `Tier ${data.tier}` : humanise(data.tier)) : null
  // Wait for the KYC check before showing editable names, so they never flash as editable.
  const waitingForLock = !!data && data.namesLocked === null && !data.kycStatus && kyc.loading

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profile & Setting" />
      <div className="grid gap-4 rounded-[2rem] border border-border bg-surface p-3 sm:p-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          {data ? (
            <ProfileImageCard
              imageUrl={data.profileImageUrl}
              name={name}
              tier={tier}
              details={details}
              onChanged={(url) => (url === undefined ? void reloadProfile() : profile.setData({ ...data, profileImageUrl: url }))}
            />
          ) : profile.loading ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : null}
          <Section title="Account Details">
            <AccountDetails />
          </Section>
          <SettingsWallets />
        </div>

        <div className="flex flex-col gap-4">
          <div id="settings-profile" tabIndex={-1} className="outline-none">
            {data ? (
              waitingForLock ? (
                <Skeleton className="h-80 rounded-3xl" />
              ) : (
                <PersonalDetailsForm profile={data} namesLocked={namesLocked(data, kyc.data?.overall === 'approved')} onSaved={reloadProfile} />
              )
            ) : profile.loading || kyc.loading ? (
              <div role="status" aria-label="Loading your profile">
                <Skeleton className="h-80 rounded-3xl" />
              </div>
            ) : (
              <Section title="Personal details">
                <ErrorState description="We could not load your profile." onRetry={profile.reload} />
              </Section>
            )}
          </div>
          <div id="settings-income" tabIndex={-1} className="outline-none">
            <IncomeSettingsPage />
          </div>
          <div id="settings-notifications" tabIndex={-1} className="outline-none">
            <NotificationSettingsPage />
          </div>
          <div id="settings-security" tabIndex={-1} className="outline-none">
            <ChangePasswordForm defaultOpen={section === 'security'} />
          </div>
        </div>
      </div>
    </div>
  )
}

const loadWallets = () => walletsApi.list()

/** Wallet shortcuts from the Web Design profile page (GET /wallets). */
function SettingsWallets() {
  const wallets = useResource(loadWallets)
  if (!wallets.data || wallets.data.length === 0) return null
  return (
    <Section title="Wallets">
      <ul className="-my-1 flex flex-col gap-2">
        {wallets.data.map((w) => (
          <li key={w.id}>
            <Link
              to={`/destinations/wallets/${encodeURIComponent(w.id)}`}
              className="flex items-center gap-3 rounded-xl p-2 hover:bg-subtle"
              style={{ backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${swatch(w.accentColor)} 10%, white), #fff)` }}
            >
              <WalletIcon colour={w.accentColor} category={w.categoryName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink">{w.name}</span>
                <span className="block truncate text-xs text-muted">{w.categoryName ?? 'No category'}</span>
              </span>
              <span className="text-sm font-medium text-ink tabular-nums">{formatNaira(w.balance, { decimals: false })}</span>
              <ChevronRight className="size-4 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}
