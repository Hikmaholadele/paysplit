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
import { IncomeSettingsPage } from '../features/settings/pages/IncomeSettingsPage'
import { NotificationSettingsPage } from '../features/settings/pages/NotificationSettingsPage'
import { ProfileSettingsPage } from '../features/settings/pages/ProfileSettingsPage'
import { SecuritySettingsPage } from '../features/settings/pages/SecuritySettingsPage'
import { SettingsLayout } from '../features/settings/pages/SettingsLayout'
import { AppLayout } from '../layouts/AppLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

/**
 * Route table. Screens not built yet are placeholders; each feature task
 * replaces its placeholder with the real page from src/features/<feature>.
 */
export const router = createBrowserRouter([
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
              {
                path: 'settings',
                element: <SettingsLayout />,
                children: [
                  { index: true, element: <Navigate to="profile" replace /> },
                  { path: 'profile', element: <ProfileSettingsPage /> },
                  { path: 'income', element: <IncomeSettingsPage /> },
                  { path: 'notifications', element: <NotificationSettingsPage /> },
                  { path: 'security', element: <SecuritySettingsPage /> },
                ],
              },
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
