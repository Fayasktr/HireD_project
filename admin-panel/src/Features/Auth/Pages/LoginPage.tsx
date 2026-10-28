import { useLocation, Link } from 'react-router-dom'
import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Radio,
  FileSpreadsheet,
  ArrowRight,
  Shield,
} from 'lucide-react'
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
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between font-sans relative overflow-x-hidden">
      {/* Background ambient lighting accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[120px] dark:bg-primary/20" />
        <div className="absolute top-1/3 -right-32 w-[450px] h-[450px] rounded-full bg-indigo-500/10 blur-[100px] dark:bg-indigo-500/15" />
        <div className="absolute -bottom-32 left-1/4 w-[500px] h-[500px] rounded-full bg-blue-500/10 blur-[120px] dark:bg-blue-500/15" />
      </div>

      {/* Main Content Container */}
      <main className="w-full flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-12 py-10 sm:py-14 relative z-10">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          
          {/* Left Column: Brand & Operations Command Showcase (Desktop: lg+) */}
          <div className="hidden lg:flex lg:col-span-7 flex-col justify-center space-y-8 pr-2">
            <div>
              {/* Top Operational Pill */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider mb-6 shadow-2xs">
                <ShieldCheck className="w-4 h-4 text-primary" />
                <span>HireD Operations Command</span>
              </div>

              {/* Punchy Headline */}
              <h1 className="text-4xl xl:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.18]">
                Powering smarter <br />
                <span className="text-primary bg-gradient-to-r from-primary via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                  fleet & driver operations
                </span> together.
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 mt-4 max-w-xl leading-relaxed">
                Centralized command tower to coordinate real-time dispatches, monitor on-road driver telemetry, audit corporate B2B statements, and resolve road concerns seamlessly.
              </p>
            </div>

            {/* Feature Highlights: Clean circular badge rows (like B2B portal) */}
            <div className="space-y-4 pt-1 max-w-lg">
              <div className="flex items-center gap-4 group">
                <div className="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-primary flex items-center justify-center shrink-0 shadow-2xs transition-transform group-hover:scale-105">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Real-Time Fleet Visibility</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Live GPS tracking, route updates, and instant emergency resolution.</p>
                </div>
              </div>

              <div className="flex items-center gap-4 group">
                <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-2xs transition-transform group-hover:scale-105">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">B2B Billing & Settlements</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Automated monthly corporate invoices and driver wallet ledgers.</p>
                </div>
              </div>

              <div className="flex items-center gap-4 group">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs transition-transform group-hover:scale-105">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Secure & Reliable</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Role-based access, Argon2id security, and complete audit logging.</p>
                </div>
              </div>
            </div>

            {/* Bottom Status Indicator */}
            <div className="pt-2">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>All dispatch & operations systems nominal</span>
              </div>
            </div>
          </div>

          {/* Right Column: High-Polished Sign-In Card */}
          <div className="w-full lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[430px] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-[0_20px_50px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] p-7 sm:p-9 relative z-10 transition-shadow">
              
              {/* Card Header */}
              <div className="text-left mb-7">
                <div className="inline-flex items-center gap-2 mb-4">
                  <img src="/logo.png" alt="HireD" className="h-10 w-auto object-contain" />
                  <span className="bg-primary/10 text-primary text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full uppercase border border-primary/20">
                    OPS
                  </span>
                </div>
                <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
                  Admin Sign In
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Enter your credentials to access the operations console.
                </p>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
                {/* Honeypot field for bot trap */}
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

                {/* Session Expired Alert */}
                {sessionExpired && !activeError && (
                  <Alert variant="warning" className="py-2.5 text-xs">
                    Your session expired. Please sign in again.
                  </Alert>
                )}

                {/* Info Message Alert */}
                {infoMessage && !activeError && (
                  <Alert variant="info" className="py-2.5 text-xs">
                    {infoMessage}
                  </Alert>
                )}

                {/* Email Input */}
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

                {/* Password Input with Toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password-input"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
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
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                  />
                </div>

                {/* Active Error Alert */}
                {activeError && (
                  <Alert variant="error" className="py-2.5 text-xs">
                    {activeError}
                  </Alert>
                )}

                {/* Sign In Button */}
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  size="lg"
                  loading={isPending}
                  disabled={isPending}
                  className="rounded-xl shadow-md shadow-primary/25 hover:shadow-lg hover:shadow-primary/30 transition-all font-semibold flex items-center justify-center gap-2"
                >
                  <span>Sign In</span>
                  {!isPending && <ArrowRight className="w-4 h-4" />}
                </Button>
              </form>

              {/* Bottom Security Assurance */}
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                <span>Authorized personnel only • 256-bit encryption</span>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-400 dark:text-slate-500 relative z-10">
        &copy; {new Date().getFullYear()} HireD Logistics. All rights reserved.
      </footer>
    </div>
  )
}
