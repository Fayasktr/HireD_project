import { useMutation } from '@tanstack/react-query'
import { useNavigate, useLocation } from 'react-router-dom'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { useAuthStore, setExplicitLogout } from '@/Features/Auth/Store/AuthStore'
import { LOGIN, LANDING_ROUTE } from '@/Lib/Constants'
import type { LoginPayload, Session } from '@/Features/Auth/Types'
import type { ApiError } from '@/Lib/Http/Errors'

export function getSafeRedirectUrl(target: unknown): string {
  if (
    typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.includes('\\') &&
    target !== LOGIN &&
    !target.startsWith(`${LOGIN}?`) &&
    !target.startsWith(`${LOGIN}/`)
  ) {
    return target
  }
  return LANDING_ROUTE
}

export function useLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)
  const clearSession = useAuthStore((state) => state.clearSession)

  return useMutation<Session, ApiError, LoginPayload>({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (session) => {
      setExplicitLogout(false)
      setSession(session)
      const searchParams = new URLSearchParams(location.search)
      const fromQuery = searchParams.get('from')
      const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from
      const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined
      const targetUrl = getSafeRedirectUrl(fromQuery || statePath)
      navigate(targetUrl, { replace: true })
    },
    onError: () => {
      clearSession()
    },
  })
}
