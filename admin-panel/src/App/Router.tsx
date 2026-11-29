/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import {
  LOGIN,
  DASHBOARD,
  ORDERS,
  TRIPS,
  TRIP_LOGS,
  LIVE_MONITOR,
  COMPANIES,
  COMPANY_DETAIL,
  B2B_ACCOUNTS,
  DRIVERS,
  DRIVER_ONBOARDING,
  INVOICES,
  APPROVALS,
  REPORTS,
  SET_PASSWORD,
  FORGOT_PASSWORD,
  USER_MANAGEMENT,
  PAYROLL,
  PAYROLL_MONTHLY_DRIVER,
  PROFILE,
  LANDING_ROUTE,
} from '@/Lib/Constants'
import { PublicRoute, PrivateRoute, RequireSuperAdmin, RequirePermission } from '@/Features/Auth/Guards'
import { ErrorFallback } from '@/Components/Error'
import { AppShell } from '@/Components/Layout/AppShell'
import { PageLoader } from '@/Components/Layout/PageLoader'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'

// Auth Pages (Lazy-Loaded)
const LoginPage = lazy(() =>
  import('@/Features/Auth/Pages/LoginPage').then((m) => ({ default: m.LoginPage }))
)
const ForgotPasswordPage = lazy(() =>
  import('@/Features/Auth/Pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
)
const SetPasswordPage = lazy(() =>
  import('@/Features/Auth/Pages/SetPasswordPage').then((m) => ({ default: m.SetPasswordPage }))
)

// Operations Pages (Lazy-Loaded)
const DashboardPage = lazy(() =>
  import('@/Components/Layout/DashboardPage').then((m) => ({ default: m.DashboardPage }))
)
const OrdersPage = lazy(() =>
  import('@/Components/Layout/OrdersPage').then((m) => ({ default: m.OrdersPage }))
)
const TripsPage = lazy(() =>
  import('@/Features/Trips/Pages/TripsPage').then((m) => ({ default: m.TripsPage }))
)
const TripDetailPage = lazy(() =>
  import('@/Features/Trips/Pages/TripDetailPage').then((m) => ({ default: m.TripDetailPage }))
)
const TripLogsPage = lazy(() =>
  import('@/Features/TripLogs/Pages/TripLogsPage').then((m) => ({ default: m.TripLogsPage }))
)
const LiveMonitorPage = lazy(() =>
  import('@/Features/Telemetry/Pages/LiveMonitorPage').then((m) => ({ default: m.LiveMonitorPage }))
)
const DriverDirectoryPage = lazy(() =>
  import('@/Features/Drivers/Pages/DriverDirectoryPage').then((m) => ({ default: m.DriverDirectoryPage }))
)
const DriverDetailPage = lazy(() =>
  import('@/Features/Drivers/Pages/DriverDetailPage').then((m) => ({ default: m.DriverDetailPage }))
)
const DriverOnboardingPage = lazy(() =>
  import('@/Features/Drivers/Pages/DriverOnboardingPage').then((m) => ({ default: m.DriverOnboardingPage }))
)

// Management & Analytics Pages (Lazy-Loaded)
const B2BAccountsPage = lazy(() =>
  import('@/Features/B2B/Pages/B2BAccountsPage').then((m) => ({ default: m.B2BAccountsPage }))
)
const CompanyDetailPage = lazy(() =>
  import('@/Features/B2B/Pages/CompanyDetailPage').then((m) => ({ default: m.CompanyDetailPage }))
)
const InvoicesPage = lazy(() =>
  import('@/Features/Invoices/Pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
)
const PayrollPage = lazy(() =>
  import('@/Features/Payroll/Pages/PayrollPage').then((m) => ({ default: m.PayrollPage }))
)
const DriverMonthlyPayoutPage = lazy(() =>
  import('@/Features/Payroll/Pages/DriverMonthlyPayoutPage').then((m) => ({
    default: m.DriverMonthlyPayoutPage,
  }))
)
const ReportsPage = lazy(() =>
  import('@/Features/Reports/Pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
)
const ApprovalsPage = lazy(() =>
  import('@/Features/Approvals/Pages/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage }))
)

// Administration & Security Pages (Lazy-Loaded)
const AdminManagementPage = lazy(() =>
  import('@/Features/AdminManagement/Pages/AdminManagementPage').then((m) => ({ default: m.AdminManagementPage }))
)
const SuperAdminProfilePage = lazy(() =>
  import('@/Features/Profile/Pages/SuperAdminProfilePage').then((m) => ({ default: m.SuperAdminProfilePage }))
)
const NotFoundPage = lazy(() =>
  import('@/Components/Layout/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
)

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Navigate to={LANDING_ROUTE} replace />,
    errorElement: <ErrorFallback />,
  },
  {
    element: <PublicRoute />,
    errorElement: <ErrorFallback />,
    children: [
      {
        path: LOGIN,
        element: (
          <Suspense fallback={<AuthLoadingScreen />}>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: FORGOT_PASSWORD,
        element: (
          <Suspense fallback={<AuthLoadingScreen />}>
            <ForgotPasswordPage />
          </Suspense>
        ),
      },
      {
        path: SET_PASSWORD,
        element: (
          <Suspense fallback={<AuthLoadingScreen />}>
            <SetPasswordPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    element: <PrivateRoute />,
    errorElement: <ErrorFallback />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: DASHBOARD,
            element: (
              <Suspense fallback={<PageLoader />}>
                <DashboardPage />
              </Suspense>
            ),
          },
          {
            element: <RequirePermission permission="orders:view" />,
            children: [
              {
                path: ORDERS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <OrdersPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="trips:view" />,
            children: [
              {
                path: TRIPS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <TripsPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permissions={['trips:view', 'trip_logs:view', 'invoices:view']} />,
            children: [
              {
                path: `${TRIPS}/:id`,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <TripDetailPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="trip_logs:view" />,
            children: [
              {
                path: TRIP_LOGS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <TripLogsPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="live_monitor:view" />,
            children: [
              {
                path: LIVE_MONITOR,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <LiveMonitorPage />
                  </Suspense>
                ),
              },
              {
                path: '/trips/live',
                element: <Navigate to={LIVE_MONITOR} replace />,
              },
              {
                path: '/live-monitor',
                element: <Navigate to={LIVE_MONITOR} replace />,
              },
            ],
          },
          {
            element: <RequirePermission permission="drivers:view" />,
            children: [
              {
                path: DRIVERS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <DriverDirectoryPage />
                  </Suspense>
                ),
              },
              {
                path: `${DRIVERS}/:driverId`,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <DriverDetailPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="drivers:onboard" />,
            children: [
              {
                path: DRIVER_ONBOARDING,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <DriverOnboardingPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="companies:view" />,
            children: [
              {
                path: COMPANIES,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <B2BAccountsPage />
                  </Suspense>
                ),
              },
              {
                path: COMPANY_DETAIL,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <CompanyDetailPage />
                  </Suspense>
                ),
              },
              {
                path: B2B_ACCOUNTS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <B2BAccountsPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="payroll:view" />,
            children: [
              {
                path: PAYROLL,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <PayrollPage />
                  </Suspense>
                ),
              },
              {
                path: PAYROLL_MONTHLY_DRIVER,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <DriverMonthlyPayoutPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="invoices:view" />,
            children: [
              {
                path: INVOICES,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <InvoicesPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="approvals:view" />,
            children: [
              {
                path: APPROVALS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <ApprovalsPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission="reports:view" />,
            children: [
              {
                path: REPORTS,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <ReportsPage />
                  </Suspense>
                ),
              },
            ],
          },
          {
            element: <RequireSuperAdmin />,
            children: [
              {
                path: USER_MANAGEMENT,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <AdminManagementPage />
                  </Suspense>
                ),
              },
              {
                path: '/admin-management',
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <AdminManagementPage />
                  </Suspense>
                ),
              },
              {
                path: '/admins',
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <AdminManagementPage />
                  </Suspense>
                ),
              },
              {
                path: PROFILE,
                element: (
                  <Suspense fallback={<PageLoader />}>
                    <SuperAdminProfilePage />
                  </Suspense>
                ),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: (
      <Suspense fallback={<PageLoader />}>
        <NotFoundPage />
      </Suspense>
    ),
  },
]

export const router = createBrowserRouter(routes)
