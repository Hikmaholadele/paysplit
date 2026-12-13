import { Construction } from 'lucide-react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PageHeader } from './PageHeader'
import { Card } from './ui/Card'
import { EmptyState } from './ui/States'

interface PlaceholderPageProps {
  title: string
  /** Which roadmap task will build this screen. */
  plannedFor: string
  breadcrumb?: boolean
}

/** Temporary screen used until the real feature is built. */
export function PlaceholderPage({ title, plannedFor, breadcrumb }: PlaceholderPageProps) {
  useDocumentTitle(title)
  return (
    <div className="space-y-6">
      <PageHeader title={title} breadcrumb={breadcrumb} />
      <Card>
        <EmptyState
          icon={<Construction className="size-6" />}
          title="Coming soon"
          description={`This screen is a placeholder. It will be built in ${plannedFor}.`}
        />
      </Card>
    </div>
  )
}
