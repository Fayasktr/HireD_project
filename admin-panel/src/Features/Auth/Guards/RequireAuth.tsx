import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'
import { LOGIN } from '@/Lib/Constants'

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
