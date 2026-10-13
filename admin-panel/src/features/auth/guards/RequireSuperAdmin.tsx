import { Navigate, Outlet } from 'react-router-dom'
import { useIsSuperAdmin } from '@/features/auth/store/authStore'
import { LANDING_ROUTE } from '@/lib/constants'

export function RequireSuperAdmin() {
  const isSuperAdmin = useIsSuperAdmin()

  if (!isSuperAdmin) {
    return <Navigate to={LANDING_ROUTE} replace />
  }

  return <Outlet />
}
