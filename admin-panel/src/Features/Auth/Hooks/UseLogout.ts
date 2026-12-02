import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { notificationApi } from '@/Features/Notifications/Api/NotificationApi'
import { ADMIN_FCM_TOKEN_STORAGE_KEY } from '@/Features/Notifications/Hooks/useFcmNotifications'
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
      try {
        const fcmToken = localStorage.getItem(ADMIN_FCM_TOKEN_STORAGE_KEY)
        if (fcmToken) {
          await notificationApi.deactivateDeviceToken(fcmToken)
          localStorage.removeItem(ADMIN_FCM_TOKEN_STORAGE_KEY)
        }
      } catch {
        // Non-blocking: continue logout even if device token deactivation fails
      }
      let serverRevoked = false
      try {
        await authApi.logout()
        serverRevoked = true
      } catch {
        // If the network request fails, clear local credentials to prevent continued UI access,
        // but do not claim the server session was definitely revoked.
      }
      setExplicitLogout(true)
      setSessionExpired(false)
      clearSession()
      return { serverRevoked }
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
