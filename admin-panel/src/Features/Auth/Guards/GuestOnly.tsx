import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'
import { getSafeRedirectUrl } from '@/Features/Auth/Hooks/UseLogin'

export function GuestOnly() {
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  if (status === 'authenticated' && accessToken) {
    const searchParams = new URLSearchParams(location.search)
    const fromQuery = searchParams.get('from')
    const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from
    const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined
    const targetUrl = getSafeRedirectUrl(fromQuery || statePath)
    return <Navigate to={targetUrl} replace />
  }

  return <Outlet />
}
