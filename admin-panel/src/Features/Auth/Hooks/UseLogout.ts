import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { useAuthStore, setExplicitLogout } from '@/Features/Auth/Store/AuthStore'
import { cancelSessionExpiration } from '@/Features/Auth/Services/SessionExpirationManager'
import { queryClient } from '@/App/QueryClient'
import { LOGIN } from '@/Lib/Constants'

export function useLogout() {
  const navigate = useNavigate()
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
      queryClient.clear()
      navigate(LOGIN, { replace: true })
    },
  })
}
