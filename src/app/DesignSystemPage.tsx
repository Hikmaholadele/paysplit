import { PiggyBank, Plus, Search, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Amount } from '../components/ui/Amount'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { buttonClasses } from '../components/ui/buttonStyles'
import { Card, Section } from '../components/ui/Card'
import { Checkbox } from '../components/ui/Checkbox'
import { DataTable, type Column } from '../components/ui/DataTable'
import { IconButton } from '../components/ui/IconButton'
import { ListRow } from '../components/ui/ListRow'
import { Modal } from '../components/ui/Modal'
import { PasswordInput } from '../components/ui/PasswordInput'
import { Select } from '../components/ui/Select'
import { Alert, EmptyState, ErrorState, LoadingState, Skeleton, SuccessState } from '../components/ui/States'
import { Tabs } from '../components/ui/Tabs'
import { TextInput } from '../components/ui/TextInput'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/*
 * Development-only gallery of the shared components (route /design-system,
 * not included in production builds). All data below is sample data.
 */

interface SampleRow {
  id: string
  destination: string
  category: string
  date: string
  status: string
  kobo: number
}

const sampleRows: SampleRow[] = [
  { id: '1', destination: 'Emergency Buffer', category: 'Savings', date: 'Nov 21, 2026', status: 'success', kobo: -4_750_000 },
  { id: '2', destination: 'Salary received', category: 'Salary', date: 'Nov 25, 2026', status: 'success', kobo: 85_000_000 },
  { id: '3', destination: 'Mother (GTBank)', category: 'Family', date: 'Nov 25, 2026', status: 'processing', kobo: -10_000_000 },
  { id: '4', destination: 'Rent Vault', category: 'Rent', date: 'Nov 25, 2026', status: 'failed', kobo: -20_000_000 },
]

const columns: Column<SampleRow>[] = [
  { key: 'destination', header: 'Destination', render: (row) => <span className="font-medium">{row.destination}</span> },
  { key: 'category', header: 'Category', render: (row) => <Badge>{row.category}</Badge> },
  { key: 'date', header: 'Date', render: (row) => row.date },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  { key: 'amount', header: 'Amount', align: 'right', render: (row) => <Amount kobo={row.kobo} signed /> },
  {
    key: 'actions',
    header: 'Actions',
    hideHeader: true,
    align: 'right',
    render: (row) => <IconButton label={`Delete ${row.destination}`} tone="danger" icon={<Trash2 className="size-4" />} />,
  },
]

type Filter = 'all' | 'active' | 'paused'

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`size-10 shrink-0 rounded-control border border-border ${className}`} />
      <code className="text-xs text-muted">{name}</code>
    </div>
  )
}

export function DesignSystemPage() {
  useDocumentTitle('Design system')
  const [filter, setFilter] = useState<Filter>('all')
  const [modalOpen, setModalOpen] = useState(false)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Design system"
        description="Shared components and tokens. Development only; sample data."
        actions={
          <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setModalOpen(true)}>
            Open modal
          </Button>
        }
      />

      <Section title="Colour tokens" description="Defined in src/index.css. Sampled or adjusted from the Figma renders, not official tokens.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Swatch name="brand" className="bg-brand" />
          <Swatch name="primary" className="bg-primary" />
          <Swatch name="canvas" className="bg-canvas" />
          <Swatch name="surface" className="bg-surface" />
          <Swatch name="subtle" className="bg-subtle" />
          <Swatch name="border-strong" className="bg-border-strong" />
          <Swatch name="ink" className="bg-ink" />
          <Swatch name="muted" className="bg-muted" />
          <Swatch name="success" className="bg-success" />
          <Swatch name="positive" className="bg-positive" />
          <Swatch name="danger" className="bg-danger" />
          <Swatch name="coral" className="bg-coral" />
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="link">Link button</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm" variant="secondary">
            Small
          </Button>
          <Button size="lg">Large</Button>
          <a href="#buttons" className={buttonClasses({ variant: 'secondary' })}>
            Link styled as button
          </a>
          <IconButton label="Search" icon={<Search className="size-5" />} />
        </div>
      </Section>

      <Section title="Form controls">
        <form className="grid gap-5 md:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
          <TextInput label="Email" type="email" placeholder="Enter your email" autoComplete="email" required />
          <PasswordInput label="Password" placeholder="Enter your password" autoComplete="current-password" required />
          <TextInput label="Monthly salary amount" leading="₦" inputMode="decimal" placeholder="850,000" hint="Enter the amount in naira." />
          <TextInput label="Account number" inputMode="numeric" defaultValue="12345" error="Account number must be 10 digits." />
          <Select
            label="Category"
            placeholder="Select a category"
            options={[
              { value: 'savings', label: 'Savings' },
              { value: 'rent', label: 'Rent' },
              { value: 'emergency', label: 'Emergency' },
            ]}
          />
          <TextInput label="Disabled field" disabled defaultValue="Locked after verification" />
          <Checkbox label="Remember me for 30 days" />
        </form>
      </Section>

      <Section
        title="Tabs, badges and table"
        actions={
          <Tabs
            label="Filter by status"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'paused', label: 'Paused' },
            ]}
          />
        }
      >
        <div className="mb-5 flex flex-wrap gap-2">
          {['success', 'pending', 'processing', 'partially_completed', 'skipped', 'paused', 'failed', 'reversed'].map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
        <DataTable caption="Sample transactions" columns={columns} rows={sampleRows} getRowKey={(row) => row.id} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="List rows">
          <div className="-mx-4 -my-2">
            <ListRow
              to="/design-system"
              leading={<span className="grid size-10 place-items-center rounded-control bg-success-soft text-success"><PiggyBank className="size-5" aria-hidden="true" /></span>}
              title="Dec Trip Fund"
              subtitle="Vacation"
              trailing={<Amount kobo={22_000_000} />}
            />
            <ListRow
              leading={<span className="grid size-10 place-items-center rounded-control bg-brand-soft text-primary"><Wallet className="size-5" aria-hidden="true" /></span>}
              title="Emergency Buffer"
              subtitle="Emergency"
              trailing={<StatusBadge status="paused" />}
            />
          </div>
        </Section>

        <Section title="Alerts">
          <div className="space-y-3">
            <Alert tone="info" title="Complete onboarding" action={<Button size="sm">Continue</Button>}>
              Verify your account to unlock splitting.
            </Alert>
            <Alert tone="success" title="Wallet created" />
            <Alert tone="warning" title="Salary still awaited">
              Your expected payday has passed and no salary has been confirmed yet.
            </Alert>
            <Alert tone="error" title="Transfer failed">
              The beneficiary bank is unavailable.
            </Alert>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <LoadingState message="Loading wallets…" />
        </Card>
        <Card>
          <EmptyState title="No wallet yet" description="You have no wallet to display yet." action={<Button size="sm">Create a wallet</Button>} />
        </Card>
        <Card>
          <ErrorState onRetry={() => undefined} />
        </Card>
        <Card>
          <SuccessState title="Identity approved" description="Your BVN and liveness check have been verified." />
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Skeleton</h2>
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Sign out of PaySplit?"
        description="You will need to sign in again to access your account."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setModalOpen(false)}>Sign out</Button>
          </>
        }
      />
    </div>
  )
}
