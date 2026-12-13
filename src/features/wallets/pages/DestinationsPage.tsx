import { Plus, UserPlus, WalletCards } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '../../../components/PageHeader'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { formatNaira } from '../../../utils/money'
import { walletsApi, type ActivityDirection } from '../api'
import { WalletActivity } from '../components/WalletActivity'
import { WalletCard } from '../components/WalletCard'
import { WalletFormModal } from '../components/WalletFormModal'
import { useWalletOptions } from '../useWalletOptions'
import { AddBeneficiaryModal } from '../../beneficiaries/components/AddBeneficiaryModal'
import { BeneficiaryList } from '../../beneficiaries/components/BeneficiaryList'

const loadWallets = () => walletsApi.list()
const loadActivity = (page: number, direction: ActivityDirection) => walletsApi.activity(page, direction)

type DestinationTab = 'wallets' | 'beneficiaries'

/**
 * Destinations: wallets (Task 7) and beneficiaries (Task 8). The tab lives
 * in the URL (?tab=beneficiaries) so links and Back return to it.
 */
export function DestinationsPage() {
  useDocumentTitle('Destinations')
  const location = useLocation()
  const navigate = useNavigate()
  const wallets = useResource(loadWallets)
  const { categories, colourOptions } = useWalletOptions()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: DestinationTab = searchParams.get('tab') === 'beneficiaries' ? 'beneficiaries' : 'wallets'
  const setTab = (next: DestinationTab) => {
    setNotice(undefined)
    setSearchParams(next === 'wallets' ? {} : { tab: next }, { replace: true })
  }
  const [creating, setCreating] = useState(false)
  const [addingBeneficiary, setAddingBeneficiary] = useState(false)
  const [beneficiaryKey, setBeneficiaryKey] = useState(0)
  const [notice, setNotice] = useState<string | undefined>(() => (location.state as { notice?: string } | null)?.notice)
  const [activityKey, setActivityKey] = useState(0)

  const total = wallets.data?.reduce((sum, w) => sum + w.balance, 0) ?? null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Destinations"
        description="Where your salary goes: savings wallets and beneficiaries."
        actions={
          tab === 'wallets' ? (
            <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
              Create wallet
            </Button>
          ) : (
            <Button leftIcon={<UserPlus className="size-4" aria-hidden="true" />} onClick={() => setAddingBeneficiary(true)}>
              Add beneficiary
            </Button>
          )
        }
      />

      <Tabs
        items={[
          { value: 'wallets', label: 'Wallets' },
          { value: 'beneficiaries', label: 'Beneficiaries' },
        ]}
        value={tab}
        onChange={setTab}
        label="Destination type"
        controls="destinations-panel"
        className="self-start"
      />

      <div id="destinations-panel" role="tabpanel" aria-label={tab === 'wallets' ? 'Wallets' : 'Beneficiaries'} className="flex flex-col gap-6">
        {notice && (
          <Alert
            tone="success"
            action={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setNotice(undefined)
                  navigate({ search: location.search }, { replace: true, state: null })
                }}
              >
                Dismiss
              </Button>
            }
          >
            {notice}
          </Alert>
        )}
        {tab === 'beneficiaries' ? (
          <BeneficiaryList key={beneficiaryKey} onAdd={() => setAddingBeneficiary(true)} />
        ) : (
          <>
            {wallets.loading && !wallets.data ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading wallets">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-56 rounded-card" />
                ))}
              </div>
            ) : wallets.error && !wallets.data ? (
              <Card>
                <ErrorState title="We could not load your wallets" description="Please try again." onRetry={wallets.reload} />
              </Card>
            ) : wallets.data && wallets.data.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<WalletCards className="size-6" />}
                  title="No wallet yet"
                  description="Create a wallet to set aside part of each salary for savings, rent, school fees or anything else."
                  action={
                    <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
                      Create a wallet
                    </Button>
                  }
                />
              </Card>
            ) : wallets.data ? (
              <section aria-labelledby="wallets-heading" className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="wallets-heading" className="text-lg font-medium text-ink">
                    Your wallets <span className="text-muted">({wallets.data.length})</span>
                  </h2>
                  {total !== null && (
                    <p className="text-sm text-muted">
                      Total in wallets <span className="font-semibold text-ink tabular-nums">{formatNaira(total)}</span>
                    </p>
                  )}
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {wallets.data.map((wallet) => (
                    <li key={wallet.id} className="flex">
                      <div className="flex w-full flex-col [&>a]:flex-1">
                        <WalletCard wallet={wallet} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <WalletActivity
              key={activityKey}
              title="All wallet activity"
              description="Money in is allocated to your wallets. Money out is moved back to your salary account."
              filters={[
                { value: 'all', label: 'All' },
                { value: 'in', label: 'Money in' },
                { value: 'out', label: 'Money out' },
              ]}
              load={loadActivity}
              showWallet
              emptyText="Allocations to your wallets and money moved back to salary will appear here."
            />
          </>
        )}
      </div>

      <WalletFormModal
        open={creating}
        onClose={() => setCreating(false)}
        categories={categories.data}
        categoriesError={!!categories.error}
        onRetryCategories={categories.reload}
        colours={colourOptions}
        onSaved={(wallet) => {
          setCreating(false)
          setNotice(wallet ? `"${wallet.name}" was created.` : 'Your wallet was created.')
          wallets.reload()
          setActivityKey((k) => k + 1)
        }}
      />
      <AddBeneficiaryModal
        open={addingBeneficiary}
        onClose={() => setAddingBeneficiary(false)}
        categories={categories.data}
        categoriesError={!!categories.error}
        onRetryCategories={categories.reload}
        onCreated={(_created, accountName) => {
          setAddingBeneficiary(false)
          setNotice(`${accountName} was added as a beneficiary.`)
          setBeneficiaryKey((k) => k + 1)
        }}
      />
    </div>
  )
}
