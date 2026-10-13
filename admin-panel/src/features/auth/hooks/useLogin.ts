import { useMutation } from '@tanstack/react-query'
import { useNavigate, useLocation } from 'react-router-dom'
import { authApi } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { LANDING_ROUTE } from '@/lib/constants'
import type { LoginPayload, Session } from '@/features/auth/types'
import type { ApiError } from '@/lib/http/errors'

export function getSafeRedirectUrl(target: unknown): string {
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') && !target.includes('\\')) {
    return target
  }
  return LANDING_ROUTE
}

export function useLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)

  return useMutation<Session, ApiError, LoginPayload>({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (session) => {
      setSession(session)
      const searchParams = new URLSearchParams(location.search)
      const fromQuery = searchParams.get('from')
      const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from
      const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined
      const targetUrl = getSafeRedirectUrl(fromQuery || statePath)
      navigate(targetUrl, { replace: true })
    },
  })
}
