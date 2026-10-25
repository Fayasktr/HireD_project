import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'
import { LOGIN } from '@/Lib/Constants'

export function RequireAuth() {
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const admin = useAuthStore((state) => state.admin)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  if (status !== 'authenticated' || !accessToken || !admin) {
    const fullPath = location.pathname + location.search
    return <Navigate to={`${LOGIN}?from=${encodeURIComponent(fullPath)}`} state={{ from: location }} replace />
  }

  return <Outlet />
}
