import { Construction } from 'lucide-react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PageHeader } from './PageHeader'
import { Card } from './ui/Card'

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
      <Card className="flex flex-col items-center gap-3 py-16 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <Construction className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-lg font-medium">Coming soon</h2>
        <p className="max-w-md text-sm text-muted">
          This screen is a placeholder. It will be built in {plannedFor}.
        </p>
      </Card>
    </div>
  )
}
