import { Section } from '../../../components/ui/Card'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { preferencesApi } from '../api'
import { PreferencesForm } from '../components/PreferencesForm'

const loadPreferences = () => preferencesApi.get()

export function NotificationSettingsPage() {
  useDocumentTitle('Notification preferences')
  const preferences = useResource(loadPreferences)

  return (
    <Section title="Notification preferences" description="Choose which updates PaySplit sends you, and how.">
      <div className="flex flex-col gap-5">
        <Alert tone="info" title="Only email is sent today">
          Email notifications are delivered now. Push and SMS choices are saved for when those channels become available; nothing is sent by push or SMS yet.
        </Alert>
        {preferences.data === undefined && preferences.loading ? (
          <div role="status" aria-label="Loading notification preferences">
            <Skeleton className="h-56" />
          </div>
        ) : preferences.error ? (
          <ErrorState description="We could not load your notification preferences." onRetry={preferences.reload} />
        ) : preferences.data ? (
          <PreferencesForm saved={preferences.data} onSaved={preferences.setData} />
        ) : (
          <EmptyState title="No preferences available" description="Your notification preferences could not be read. Please try again later." />
        )}
      </div>
    </Section>
  )
}
