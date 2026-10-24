import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import { LOGIN, DASHBOARD, ORDERS, SET_PASSWORD, ADMINS, LANDING_ROUTE } from '@/lib/constants'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { SetPasswordPage } from '@/features/auth/pages/SetPasswordPage'
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/features/auth/guards'
import { AppShell } from '@/components/layout/AppShell'
import { DashboardPage } from '@/components/layout/DashboardPage'
import { OrdersPage } from '@/components/layout/OrdersPage'
import { AdminManagementPage } from '@/features/admin-management/pages/AdminManagementPage'
import { NotFoundPage } from '@/components/layout/NotFoundPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Navigate to={LANDING_ROUTE} replace />,
  },
  {
    element: <GuestOnly />,
    children: [
      {
        path: LOGIN,
        element: <LoginPage />,
      },
      {
        path: SET_PASSWORD,
        element: <SetPasswordPage />,
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: DASHBOARD,
            element: <DashboardPage />,
          },
          {
            path: ORDERS,
            element: <OrdersPage />,
          },
          {
            element: <RequireSuperAdmin />,
            children: [
              {
                path: ADMINS,
                element: <AdminManagementPage />,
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
