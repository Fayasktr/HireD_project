import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import { AuthLoadingScreen } from '@/features/auth/components/AuthLoadingScreen'
import { LOGIN } from '@/lib/constants'

export function RequireAuth() {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  if (status === 'unauthenticated') {
    const fullPath = location.pathname + location.search
    return <Navigate to={`${LOGIN}?from=${encodeURIComponent(fullPath)}`} state={{ from: location }} replace />
  }

  return <Outlet />
}
