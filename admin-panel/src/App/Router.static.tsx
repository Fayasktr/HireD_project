import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import {
  LOGIN,
  DASHBOARD,
  ORDERS,
  TRIPS,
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
  ADMINS,
  USER_MANAGEMENT,
  PAYROLL,
  PAYROLL_MONTHLY_DRIVER,
  PROFILE,
  LANDING_ROUTE,
} from '@/Lib/Constants'
import { LoginPage } from '@/Features/Auth/Pages/LoginPage'
import { SetPasswordPage } from '@/Features/Auth/Pages/SetPasswordPage'
import { ForgotPasswordPage } from '@/Features/Auth/Pages/ForgotPasswordPage'
import { PublicRoute, PrivateRoute, RequireSuperAdmin, RequirePermission } from '@/Features/Auth/Guards'
import { ErrorFallback } from '@/Components/Error'
import { AppShell } from '@/Components/Layout/AppShell'
import { DashboardPage } from '@/Components/Layout/DashboardPage'
import { OrdersPage } from '@/Components/Layout/OrdersPage'
import { TripsPage } from '@/Features/Trips/Pages/TripsPage'
import { TripDetailPage } from '@/Features/Trips/Pages/TripDetailPage'
import { LiveMonitorPage } from '@/Features/Telemetry/Pages/LiveMonitorPage'
import { AdminManagementPage } from '@/Features/AdminManagement/Pages/AdminManagementPage'
import { SuperAdminProfilePage } from '@/Features/Profile/Pages/SuperAdminProfilePage'
import { B2BAccountsPage } from '@/Features/B2B/Pages/B2BAccountsPage'
import { CompanyDetailPage } from '@/Features/B2B/Pages/CompanyDetailPage'
import { DriverDirectoryPage } from '@/Features/Drivers/Pages/DriverDirectoryPage'
import { DriverDetailPage } from '@/Features/Drivers/Pages/DriverDetailPage'
import { DriverOnboardingPage } from '@/Features/Drivers/Pages/DriverOnboardingPage'
import { ReportsPage } from '@/Features/Reports/Pages/ReportsPage'
import { InvoicesPage } from '@/Features/Invoices/Pages/InvoicesPage'
import { ApprovalsPage } from '@/Features/Approvals/Pages/ApprovalsPage'
import { PayrollPage } from '@/Features/Payroll/Pages/PayrollPage'
import { DriverMonthlyPayoutPage } from '@/Features/Payroll/Pages/DriverMonthlyPayoutPage'
import { NotFoundPage } from '@/Components/Layout/NotFoundPage'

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
        element: <LoginPage />,
      },
      {
        path: FORGOT_PASSWORD,
        element: <ForgotPasswordPage />,
      },
      {
        path: SET_PASSWORD,
        element: <SetPasswordPage />,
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
            element: <DashboardPage />,
          },
          {
            element: <RequirePermission permission="orders:view" />,
            children: [
              {
                path: ORDERS,
                element: <OrdersPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="trips:view" />,
            children: [
              {
                path: TRIPS,
                element: <TripsPage />,
              },
            ],
          },
          {
            element: <RequirePermission permissions={['trips:view', 'trip_logs:view', 'invoices:view']} />,
            children: [
              {
                path: `${TRIPS}/:id`,
                element: <TripDetailPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="live_monitor:view" />,
            children: [
              {
                path: LIVE_MONITOR,
                element: <LiveMonitorPage />,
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
                element: <DriverDirectoryPage />,
              },
              {
                path: `${DRIVERS}/:driverId`,
                element: <DriverDetailPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="drivers:onboard" />,
            children: [
              {
                path: DRIVER_ONBOARDING,
                element: <DriverOnboardingPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="companies:view" />,
            children: [
              {
                path: COMPANIES,
                element: <B2BAccountsPage />,
              },
              {
                path: COMPANY_DETAIL,
                element: <CompanyDetailPage />,
              },
              {
                path: B2B_ACCOUNTS,
                element: <B2BAccountsPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="payroll:view" />,
            children: [
              {
                path: PAYROLL,
                element: <PayrollPage />,
              },
              {
                path: PAYROLL_MONTHLY_DRIVER,
                element: <DriverMonthlyPayoutPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="invoices:view" />,
            children: [
              {
                path: INVOICES,
                element: <InvoicesPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="approvals:view" />,
            children: [
              {
                path: APPROVALS,
                element: <ApprovalsPage />,
              },
            ],
          },
          {
            element: <RequirePermission permission="reports:view" />,
            children: [
              {
                path: REPORTS,
                element: <ReportsPage />,
              },
            ],
          },
          {
            element: <RequireSuperAdmin />,
            children: [
              {
                path: USER_MANAGEMENT,
                element: <AdminManagementPage />,
              },
              {
                path: ADMINS,
                element: <AdminManagementPage />,
              },
              {
                path: '/admin-management',
                element: <AdminManagementPage />,
              },
              {
                path: '/admins',
                element: <AdminManagementPage />,
              },
              {
                path: PROFILE,
                element: <SuperAdminProfilePage />,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]

export const router = createBrowserRouter(routes)
