import { Navigate, Outlet } from 'react-router-dom'
import { useIsSuperAdmin } from '@/Features/Auth/Store/AuthStore'
import { LANDING_ROUTE } from '@/Lib/Constants'

export function RequireSuperAdmin() {
  const isSuperAdmin = useIsSuperAdmin()

  if (!isSuperAdmin) {
    return <Navigate to={LANDING_ROUTE} replace />
  }

  return <Outlet />
}
