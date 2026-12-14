import { createBrowserRouter, Navigate } from 'react-router'
import { AuthRoot } from '../features/auth/AuthRoot'
import { RequireAuth, RequireGuest } from '../features/auth/guards'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { SetPasswordPage } from '../features/auth/pages/SetPasswordPage'
import { SignupPage } from '../features/auth/pages/SignupPage'
import { VerifyEmailPage } from '../features/auth/pages/VerifyEmailPage'
import { WelcomePage } from '../features/auth/pages/WelcomePage'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { DestinationsPage } from '../features/wallets/pages/DestinationsPage'
import { BeneficiaryDetailPage } from '../features/beneficiaries/pages/BeneficiaryDetailPage'
import { RuleDetailPage } from '../features/splitRules/pages/RuleDetailPage'
import { SplitRulesPage } from '../features/splitRules/pages/SplitRulesPage'
import { TransactionDetailPage } from '../features/transactions/pages/TransactionDetailPage'
import { TransactionsPage } from '../features/transactions/pages/TransactionsPage'
import { WalletDetailPage } from '../features/wallets/pages/WalletDetailPage'
import { OnboardingPage } from '../features/onboarding/pages/OnboardingPage'
import { NotificationsPage } from '../features/notifications/pages/NotificationsPage'
import { ProfileSettingsPage } from '../features/settings/pages/ProfileSettingsPage'
import { AnalyticsPage } from '../features/analytics/AnalyticsPage'
import { AppLayout } from '../layouts/AppLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

/**
 * Route table. Screens not built yet are placeholders; each feature task
 * replaces its placeholder with the real page from src/features/<feature>.
 */
export const router = createBrowserRouter([
  // KYC demo mode: simulated walkthrough for recordings. Exists only in the
  // dev server with VITE_KYC_DEMO=true. Both checks are replaced at build
  // time, so production builds contain no demo code even if the flag is set.
  // It sits outside AuthRoot: it never reads or changes the real session.
  ...(import.meta.env.DEV && import.meta.env.VITE_KYC_DEMO === 'true'
    ? [
        {
          path: '/demo/kyc',
          errorElement: <RouteErrorPage />,
          lazy: () => import('../features/kycDemo/KycDemoPage').then((m) => ({ Component: m.KycDemoPage })),
        },
      ]
    : []),
  {
    element: <AuthRoot />,
    errorElement: <RouteErrorPage />,
    children: [
      // Signed-out only: signed-in users are sent to the dashboard.
      {
        element: <RequireGuest />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: '/login', element: <LoginPage /> },
              { path: '/signup', element: <SignupPage /> },
              { path: '/verify-email', element: <VerifyEmailPage /> },
              { path: '/forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
        ],
      },
      // Needs the in-memory setup token from email verification.
      {
        element: <AuthLayout />,
        children: [{ path: '/set-password', element: <SetPasswordPage /> }],
      },
      // Signed-in only.
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: '/welcome', element: <WelcomePage /> }],
          },
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'onboarding', element: <OnboardingPage /> },
              { path: 'transactions', element: <TransactionsPage /> },
              { path: 'transactions/:id', element: <TransactionDetailPage /> },
              { path: 'destinations', element: <DestinationsPage /> },
              { path: 'destinations/wallets/:id', element: <WalletDetailPage /> },
              { path: 'destinations/beneficiaries/:id', element: <BeneficiaryDetailPage /> },
              { path: 'split-rules', element: <SplitRulesPage /> },
              { path: 'split-rules/:id', element: <RuleDetailPage /> },
              // One "Profile & Setting" page (Web Design); section URLs scroll to their section.
              { path: 'settings', element: <Navigate to="/settings/profile" replace /> },
              { path: 'settings/:section', element: <ProfileSettingsPage /> },
              { path: 'analytics', element: <AnalyticsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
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
    ],
  },
])
