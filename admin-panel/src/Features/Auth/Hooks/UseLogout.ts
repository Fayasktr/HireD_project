import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { useAuthStore, setExplicitLogout } from '@/Features/Auth/Store/AuthStore'
import { queryClient } from '@/App/QueryClient'
import { LOGIN } from '@/Lib/Constants'

export function useLogout() {
  const navigate = useNavigate()
  const clearSession = useAuthStore((state) => state.clearSession)
  const setSessionExpired = useAuthStore((state) => state.setSessionExpired)

  return useMutation({
    mutationFn: async () => {
      setExplicitLogout(true)
      setSessionExpired(false)
      clearSession()
      return authApi.logout()
    },
    onSettled: () => {
      setExplicitLogout(true)
      setSessionExpired(false)
      clearSession()
      queryClient.clear()
      navigate(LOGIN, { replace: true })
    },
  })
}
