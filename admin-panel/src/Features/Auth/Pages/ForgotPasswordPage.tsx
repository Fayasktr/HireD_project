import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Button, Input, Alert } from '@/Components/Ui'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { LOGIN } from '@/Lib/Constants'
import type { ApiError } from '@/Lib/Http/Errors'

export function ForgotPasswordPage() {
  const mountTimeRef = useRef<number>(0)

  useEffect(() => {
    mountTimeRef.current = Date.now()
  }, [])

  const [email, setEmail] = useState('')
  const [companyWebsite, setCompanyWebsite] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  function handleEmailChange(e: ChangeEvent<HTMLInputElement>) {
    setEmail(e.target.value)
    if (emailError) setEmailError(null)
    if (apiError) setApiError(null)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (isSubmitting) return

    setApiError(null)
    setEmailError(null)

    const cleanedEmail = email.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!cleanedEmail) {
      setEmailError('Email is required')
      return
    }

    if (!emailRegex.test(cleanedEmail)) {
      setEmailError('Please enter a valid email address')
      return
    }

    setIsSubmitting(true)

    // Honeypot bot protection check: fail silently with neutral success if bot filled honeypot or submitted under 1.5s
    const elapsed = Date.now() - mountTimeRef.current
    if (companyWebsite || elapsed < 1500) {
      setTimeout(() => {
        setIsSubmitting(false)
        setIsSubmitted(true)
      }, 800)
      return
    }

    try {
      await authApi.forgotPassword({
        email: cleanedEmail,
        companyWebsite: companyWebsite || undefined,
      })
      setIsSubmitted(true)
    } catch (err) {
      const error = err as ApiError
      setApiError(error.message || 'Unable to process your request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleReset() {
    setEmail('')
    setEmailError(null)
    setApiError(null)
    setIsSubmitted(false)
  }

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
            <h1 className="text-xl font-bold text-text">
              {isSubmitted ? 'Check Your Email' : 'Reset Admin Password'}
            </h1>
            <p className="text-sm text-text-muted mt-1.5">
              {isSubmitted
                ? 'We have sent password reset instructions to your address.'
                : 'Enter your administrator email address and we will send you a secure password reset link.'}
            </p>
          </div>

          {isSubmitted ? (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                <CheckCircle2 className="h-7 w-7" />
              </div>

              <div className="rounded-xl bg-surface-alt border border-border p-4 text-left space-y-2">
                <p className="text-sm text-text font-medium">
                  If an account is associated with <span className="font-semibold text-text">{email}</span>, password reset instructions have been sent.
                </p>
                <p className="text-xs text-text-muted">
                  The password reset link will expire in 15 minutes. Check your spam folder if you do not receive it shortly.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <Link
                  to={LOGIN}
                  className="inline-flex items-center justify-center rounded-xl font-medium font-sans transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 bg-primary text-white hover:bg-primary-hover active:bg-primary-hover shadow-xs px-5 py-2.5 text-base gap-2.5 font-semibold w-full"
                >
                  Back to Sign In
                </Link>

                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-primary hover:text-primary-hover hover:underline cursor-pointer font-medium"
                >
                  Send to a different email address
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Honeypot field for bot deterrence */}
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

              {apiError && (
                <Alert variant="error" className="py-3">
                  {apiError}
                </Alert>
              )}

              <Input
                label="Administrator Email Address"
                type="email"
                autoComplete="email"
                placeholder="admin@hired.com"
                value={email}
                onChange={handleEmailChange}
                error={emailError || undefined}
                leftIcon={<Mail className="h-4 w-4" />}
                autoFocus
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="lg"
                loading={isSubmitting}
                disabled={isSubmitting}
              >
                Send Reset Link
              </Button>

              <div className="text-center pt-2">
                <Link
                  to={LOGIN}
                  className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text font-medium transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>

      <footer className="mt-8 text-center text-xs text-text-muted">
        &copy; HireD
      </footer>
    </div>
  )
}
