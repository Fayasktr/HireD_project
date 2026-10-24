import { useEffect } from 'react'
import { authApi } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { decodeJwtAdmin } from '@/features/auth/utils/jwt'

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
        try {
          admin = await authApi.getMe()
        } catch {
          admin = decodeJwtAdmin(session.accessToken)
        }
      }
      if (!admin) {
        throw new Error('Unable to resolve admin profile.')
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
