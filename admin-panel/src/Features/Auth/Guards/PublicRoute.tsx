import { Suspense, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'
import { getSafeRedirectUrl } from '@/Features/Auth/Hooks/UseLogin'
import { LANDING_ROUTE } from '@/Lib/Constants'

export interface PublicRouteProps {
  children?: ReactNode
  redirectTo?: string
  restricted?: boolean
}

export function PublicRoute({
  children,
  redirectTo = LANDING_ROUTE,
  restricted = true,
}: PublicRouteProps = {}) {
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  if (restricted && status === 'authenticated' && accessToken) {
    const searchParams = new URLSearchParams(location.search)
    const fromQuery = searchParams.get('from')
    const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from
    const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined
    const targetUrl = getSafeRedirectUrl(fromQuery || statePath)
    return <Navigate to={targetUrl || redirectTo} replace />
  }

  return (
    <Suspense fallback={<AuthLoadingScreen />}>
      {children ? <>{children}</> : <Outlet />}
    </Suspense>
  )
}

export default PublicRoute
