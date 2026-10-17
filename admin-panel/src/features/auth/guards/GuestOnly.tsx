import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import { AuthLoadingScreen } from '@/features/auth/components/AuthLoadingScreen'
import { getSafeRedirectUrl } from '@/features/auth/hooks/useLogin'

export function GuestOnly() {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  if (status === 'authenticated') {
    const searchParams = new URLSearchParams(location.search)
    const fromQuery = searchParams.get('from')
    const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from
    const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined
    const targetUrl = getSafeRedirectUrl(fromQuery || statePath)
    return <Navigate to={targetUrl} replace />
  }

  return <Outlet />
}
