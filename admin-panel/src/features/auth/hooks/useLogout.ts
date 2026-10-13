import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { queryClient } from '@/app/queryClient'
import { LOGIN } from '@/lib/constants'

export function useLogout() {
  const navigate = useNavigate()
  const clearSession = useAuthStore((state) => state.clearSession)
  const setSessionExpired = useAuthStore((state) => state.setSessionExpired)

  return useMutation({
    mutationFn: async () => {
      setSessionExpired(false)
      return authApi.logout()
    },
    onSettled: () => {
      setSessionExpired(false)
      clearSession()
      queryClient.clear()
      navigate(LOGIN, { replace: true })
    },
  })
}
