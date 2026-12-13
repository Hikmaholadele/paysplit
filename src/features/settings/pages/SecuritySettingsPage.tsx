import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { ChangePasswordForm } from '../components/ChangePasswordForm'

/** Password only: the API offers no two-factor, session or device management. */
export function SecuritySettingsPage() {
  useDocumentTitle('Password & security')
  return <ChangePasswordForm />
}
