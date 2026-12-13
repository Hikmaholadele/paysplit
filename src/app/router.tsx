import { createBrowserRouter } from 'react-router'
import { PlaceholderPage } from '../components/PlaceholderPage'
import { AppLayout } from '../layouts/AppLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

/**
 * Route table. Every screen is a placeholder for now; each feature task
 * replaces its placeholder with the real page from src/features/<feature>.
 */
export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <PlaceholderPage title="Sign in" plannedFor="Task 4 (Authentication)" breadcrumb={false} /> },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <PlaceholderPage title="Dashboard" plannedFor="Task 6 (Dashboard)" breadcrumb={false} /> },
          { path: 'transactions', element: <PlaceholderPage title="Transactions" plannedFor="Task 10 (Transactions)" /> },
          { path: 'destinations', element: <PlaceholderPage title="Destinations" plannedFor="Tasks 7 and 8 (Wallets and Beneficiaries)" /> },
          { path: 'split-rules', element: <PlaceholderPage title="Split Rules" plannedFor="Task 9 (Split Rules)" /> },
          { path: 'settings', element: <PlaceholderPage title="Profile & Settings" plannedFor="Task 11 (Settings and Notifications)" /> },
          // Development-only component gallery; removed from production builds.
          ...(import.meta.env.DEV
            ? [
                {
                  path: 'design-system',
                  lazy: () => import('./DesignSystemPage').then((m) => ({ Component: m.DesignSystemPage })),
                },
              ]
            : []),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
