import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { useAuthStore, setExplicitLogout } from '@/Features/Auth/Store/AuthStore'
import { cancelSessionExpiration } from '@/Features/Auth/Services/SessionExpirationManager'
import { queryClient as globalQueryClient } from '@/App/QueryClient'
import { LOGIN } from '@/Lib/Constants'

export function useLogout() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const clearSession = useAuthStore((state) => state.clearSession)
  const setSessionExpired = useAuthStore((state) => state.setSessionExpired)

  return useMutation({
    mutationFn: async () => {
      cancelSessionExpiration()
      setExplicitLogout(true)
      setSessionExpired(false)
      clearSession()
      return authApi.logout()
    },
    onSettled: () => {
      cancelSessionExpiration()
      setExplicitLogout(true)
      setSessionExpired(false)
      clearSession()
      try {
        queryClient.cancelQueries()
        queryClient.clear()
        globalQueryClient.clear()
      } catch {
        // Safe fallback
      }
      navigate(LOGIN, { replace: true })
    },
  })
}
