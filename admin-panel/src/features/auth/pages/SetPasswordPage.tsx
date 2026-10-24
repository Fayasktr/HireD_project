import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { Lock, Eye, EyeOff, Check, X } from 'lucide-react'
import { Button, Input, Alert } from '@/components/ui'
import { authApi } from '@/features/auth/api/authApi'
import { validatePasswordRules } from '@/features/auth/utils/passwordRules'
import { LOGIN } from '@/lib/constants'
import type { ApiError } from '@/lib/http/errors'

export function SetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()

  // Read ?token= on load, strip it immediately from address bar, keep in memory only
  const [token] = useState<string | null>(() => {
    const search = location.search || (typeof window !== 'undefined' ? window.location.search : '')
    const params = new URLSearchParams(search)
    const rawToken = params.get('token')
    if (rawToken && typeof window !== 'undefined') {
      const path = location.pathname || window.location.pathname || '/set-password'
      window.history.replaceState({}, '', path)
    }
    return rawToken
  })

  // Set no-referrer policy for this page
  useEffect(() => {
    let meta = document.querySelector('meta[name="referrer"]') as HTMLMetaElement | null
    const created = !meta
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'referrer'
      document.head.appendChild(meta)
    }
    const prevContent = meta.content
    meta.content = 'no-referrer'

    return () => {
      if (created && meta && meta.parentNode) {
        meta.parentNode.removeChild(meta)
      } else if (meta) {
        meta.content = prevContent
      }
    }
  }, [])

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validation = validatePasswordRules(newPassword)

  function getErrorMessage(err: ApiError): string {
    switch (err.code) {
      case 'TOKEN_INVALID':
        return 'This link is invalid. Ask your super admin to send a new one.'
      case 'TOKEN_EXPIRED':
        return 'This link has expired. Ask your super admin to send a new one.'
      case 'WEAK_PASSWORD':
        return 'Password must be at least 8 characters and include at least 1 number and 1 symbol.'
      default:
        return err.message || 'Failed to set password. Please try again.'
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (isSubmitting || !token) return

    setApiError(null)
    setPasswordError(null)
    setConfirmError(null)

    if (!newPassword) {
      setPasswordError('New password is required')
      return
    }

    if (!validation.isValid) {
      setPasswordError('Password does not meet all requirements')
      return
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your password')
      return
    }

    if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match')
      return
    }

    try {
      setIsSubmitting(true)
      await authApi.setPassword({ token, newPassword })
      navigate(LOGIN, {
        state: { infoMessage: 'Password set. You can now sign in.' },
        replace: true,
      })
    } catch (err) {
      setApiError(getErrorMessage(err as ApiError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-page flex flex-col justify-between items-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full flex-1 flex flex-col items-center justify-center">
        <div className="w-full max-w-[440px] bg-surface rounded-2xl shadow-card border border-border p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-4">
              <span className="text-2xl font-bold tracking-tight text-text">
                Hire<span className="text-primary">D</span>
              </span>
              <span className="bg-primary/10 text-primary text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
                OPS
              </span>
            </div>
            <h1 className="text-xl font-bold text-text">Set Admin Password</h1>
            <p className="text-sm text-text-muted mt-1.5">
              Create a secure password to access your admin account.
            </p>
          </div>

          {!token ? (
            <div className="space-y-6">
              <Alert variant="error">
                This link is invalid. Ask your super admin to send a new one.
              </Alert>
              <div className="text-center">
                <Link
                  to={LOGIN}
                  className="text-sm font-semibold text-primary hover:text-primary-hover"
                >
                  Return to sign in
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {apiError && (
                <Alert variant="error" className="py-3">
                  {apiError}
                </Alert>
              )}

              {/* New Password */}
              <Input
                label="New Password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value)
                  if (passwordError) setPasswordError(null)
                  if (apiError) setApiError(null)
                }}
                error={passwordError || undefined}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="text-text-muted hover:text-text cursor-pointer p-1"
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              {/* Live Checklist */}
              <div className="rounded-xl bg-page p-3.5 border border-border space-y-2">
                <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Password Requirements
                </p>
                <div className="space-y-1.5 text-xs">
                  <div
                    className={`flex items-center gap-2 ${
                      validation.hasMinLength ? 'text-success-text font-medium' : 'text-text-muted'
                    }`}
                  >
                    {validation.hasMinLength ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-success-text" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    )}
                    <span>At least 8 characters</span>
                  </div>
                  <div
                    className={`flex items-center gap-2 ${
                      validation.hasNumber ? 'text-success-text font-medium' : 'text-text-muted'
                    }`}
                  >
                    {validation.hasNumber ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-success-text" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    )}
                    <span>At least 1 number</span>
                  </div>
                  <div
                    className={`flex items-center gap-2 ${
                      validation.hasSymbol ? 'text-success-text font-medium' : 'text-text-muted'
                    }`}
                  >
                    {validation.hasSymbol ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-success-text" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    )}
                    <span>At least 1 symbol</span>
                  </div>
                </div>
              </div>

              {/* Confirm Password */}
              <Input
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (confirmError) setConfirmError(null)
                  if (apiError) setApiError(null)
                }}
                error={confirmError || undefined}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="text-text-muted hover:text-text cursor-pointer p-1"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
              >
                Set Password
              </Button>
            </form>
          )}
        </div>
      </div>

      <footer className="mt-8 text-center text-xs text-text-muted">
        © HireD
      </footer>
    </div>
  )
}
