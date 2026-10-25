import { useEffect } from 'react'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'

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
          admin = await authApi.getMe(session.accessToken)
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
