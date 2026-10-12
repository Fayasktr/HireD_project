import { useEffect } from 'react'
import { authApi } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'

let restorePromise: Promise<void> | null = null

export function restoreSessionOnce(): Promise<void> {
  if (restorePromise) {
    return restorePromise
  }

  restorePromise = (async () => {
    try {
      const session = await authApi.refresh()
      let admin = session.admin
      if (!admin) {
        admin = await authApi.getMe()
      }
      useAuthStore.getState().setSession({
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        admin,
      })
    } catch {
      useAuthStore.getState().clearSession()
    }
  })()

  return restorePromise
}

export function resetRestorePromise(): void {
  restorePromise = null
}

export function useSessionRestore(): void {
  useEffect(() => {
    restoreSessionOnce()
  }, [])
}
