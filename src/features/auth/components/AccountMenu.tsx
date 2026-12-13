import { LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Modal } from '../../../components/ui/Modal'
import { useAuth } from '../authContext'

/** Avatar button that opens the account panel, with sign out confirmation. */
export function AccountMenu({ triggerClassName }: { triggerClassName: string }) {
  const { user, logout } = useAuth()
  const [panel, setPanel] = useState<'closed' | 'account' | 'confirm'>('closed')
  const [signingOut, setSigningOut] = useState(false)

  const name = [user?.firstName, user?.lastName].filter((v) => typeof v === 'string' && v).join(' ')
  const email = typeof user?.email === 'string' ? user.email : undefined

  async function handleSignOut() {
    setSigningOut(true)
    // Clearing the session unmounts this menu; the route guard then shows sign in.
    await logout()
  }

  return (
    <>
      <button type="button" className={triggerClassName} aria-label="Account" onClick={() => setPanel('account')}>
        <UserRound className="size-5" aria-hidden="true" />
      </button>

      <Modal open={panel === 'account'} onClose={() => setPanel('closed')} title={name || 'Your account'} description={email} size="sm"
        footer={
          <>
            <Button variant="secondary" leftIcon={<LogOut className="size-4" aria-hidden="true" />} onClick={() => setPanel('confirm')}>
              Log out
            </Button>
            <Link to="/settings" className={buttonClasses()} onClick={() => setPanel('closed')}>
              View profile
            </Link>
          </>
        }
      />

      <Modal
        open={panel === 'confirm'}
        onClose={() => setPanel('closed')}
        title="Sign out of PaySplit?"
        description="You will be signed out on all your devices and will need to sign in again."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPanel('closed')} disabled={signingOut}>
              Cancel
            </Button>
            <Button onClick={handleSignOut} loading={signingOut}>
              Sign out
            </Button>
          </>
        }
      />
    </>
  )
}
