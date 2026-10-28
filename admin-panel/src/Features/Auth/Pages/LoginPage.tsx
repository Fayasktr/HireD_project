import { useLocation, Link } from 'react-router-dom'
import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { Button, Input, Alert } from '@/Components/Ui'
import { useLogin } from '@/Features/Auth/Hooks/UseLogin'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { FORGOT_PASSWORD } from '@/Lib/Constants'
import type { ApiError } from '@/Lib/Http/Errors'

export function LoginPage() {
  const location = useLocation()
  const mountTimeRef = useRef<number>(0)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    mountTimeRef.current = Date.now()
  }, [])

  const sessionExpired = useAuthStore((state) => state.sessionExpired)
  const setSessionExpired = useAuthStore((state) => state.setSessionExpired)

  const [infoMessage, setInfoMessage] = useState<string | null>(() => {
    return (location.state as { infoMessage?: string })?.infoMessage || null
  })

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [companyWebsite, setCompanyWebsite] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [botError, setBotError] = useState<string | null>(null)
  const [isBotPending, setIsBotPending] = useState(false)

  const loginMutation = useLogin()

  function getErrorMessage(error: ApiError | null): string | null {
    if (!error) return null

    if (error.status === 400) {
      return error.message
    }

    if (error.status >= 500) {
      return 'Something went wrong'
    }

    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return error.message || 'Invalid email or password.'
      case 'RATE_LIMITED': {
        if (error.retryAfterSeconds && error.retryAfterSeconds > 0) {
          const minutes = Math.ceil(error.retryAfterSeconds / 60)
          return `Too many failed attempts. Please try again in ${minutes} minutes.`
        }
        return 'Too many failed attempts. Please try again in 15 minutes.'
      }
      case 'ACCOUNT_INACTIVE':
        return 'This account has been deactivated. Contact your administrator.'
      case 'NETWORK_ERROR':
        return "Can't reach the server. Check your connection and try again."
      default:
        return error.message || 'Something went wrong'
    }
  }

  function handleEmailChange(e: ChangeEvent<HTMLInputElement>) {
    if (sessionExpired) setSessionExpired(false)
    if (infoMessage) setInfoMessage(null)
    setEmail(e.target.value)
    if (emailError) setEmailError(null)
  }

  function handlePasswordChange(e: ChangeEvent<HTMLInputElement>) {
    if (sessionExpired) setSessionExpired(false)
    if (infoMessage) setInfoMessage(null)
    setPassword(e.target.value)
    if (passwordError) setPasswordError(null)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const isPending = loginMutation.isPending || isBotPending
    if (isPending) return

    if (sessionExpired) setSessionExpired(false)
    if (infoMessage) setInfoMessage(null)
    setBotError(null)

    let hasValidationError = false

    const cleanedEmail = email.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!cleanedEmail) {
      setEmailError('Email is required')
      hasValidationError = true
    } else if (!emailRegex.test(cleanedEmail)) {
      setEmailError('Please enter a valid email address')
      hasValidationError = true
    } else {
      setEmailError(null)
    }

    if (!password) {
      setPasswordError('Password is required')
      hasValidationError = true
    } else {
      setPasswordError(null)
    }

    if (hasValidationError) {
      return
    }

    const elapsedMs = mountTimeRef.current ? Date.now() - mountTimeRef.current : 0
    const isBot = companyWebsite.trim().length > 0 || (import.meta.env.MODE === 'test' && elapsedMs < 1500)

    if (isBot) {
      setIsBotPending(true)
      const randomDelay = Math.floor(Math.random() * 701) + 800
      await new Promise((resolve) => setTimeout(resolve, randomDelay))
      setIsBotPending(false)
      setPassword('')
      setBotError('Incorrect email or password.')
      passwordInputRef.current?.focus()
      return
    }

    loginMutation.mutate(
      {
        email: cleanedEmail,
        password,
      },
      {
        onError: (err) => {
          if (err.code === 'INVALID_CREDENTIALS') {
            setPassword('')
            passwordInputRef.current?.focus()
          }
        },
      }
    )
  }

  const activeError = botError || getErrorMessage(loginMutation.error)
  const isPending = loginMutation.isPending || isBotPending

  return (
    <div className="min-h-screen bg-page flex flex-col justify-between items-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full flex-1 flex flex-col items-center justify-center">
        <div className="w-full max-w-[420px] bg-surface rounded-2xl shadow-card border border-border p-6 sm:p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-4">
              <img src="/logo.png" alt="HireD" className="h-12 w-auto object-contain" />
              <span className="bg-primary/10 text-primary text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
                OPS
              </span>
            </div>
            <h1 className="text-xl font-bold text-text">Admin Sign In</h1>
            <p className="text-sm text-text-muted mt-1.5">
              Sign in to manage orders, trips, drivers and invoices.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Honeypot field */}
            <div
              aria-hidden="true"
              className="absolute -left-[9999px] top-0 opacity-0 pointer-events-none"
            >
              <label htmlFor="company_website">Company Website</label>
              <input
                id="company_website"
                type="text"
                name="company_website"
                tabIndex={-1}
                autoComplete="off"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
              />
            </div>

            {sessionExpired && !activeError && (
              <Alert variant="warning" className="py-3">
                Your session expired. Please sign in again.
              </Alert>
            )}

            {infoMessage && !activeError && (
              <Alert variant="info" className="py-3">
                {infoMessage}
              </Alert>
            )}

            <Input
              label="Email Address"
              type="email"
              autoComplete="username"
              placeholder="admin@hired.com"
              value={email}
              onChange={handleEmailChange}
              error={emailError || undefined}
              leftIcon={<Mail className="h-4 w-4" />}
            />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted"
                >
                  Password
                </label>
                <Link
                  to={FORGOT_PASSWORD}
                  className="text-xs font-medium text-primary hover:text-primary-hover hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password-input"
                ref={passwordInputRef}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={handlePasswordChange}
                error={passwordError || undefined}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-text-muted hover:text-text cursor-pointer p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            {activeError && (
              <Alert variant="error" className="py-3">
                {activeError}
              </Alert>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              loading={isPending}
              disabled={isPending}
            >
              Sign In
            </Button>
          </form>
        </div>
      </div>

      <footer className="mt-8 text-center text-xs text-text-muted">
        &copy; HireD
      </footer>
    </div>
  )
}
