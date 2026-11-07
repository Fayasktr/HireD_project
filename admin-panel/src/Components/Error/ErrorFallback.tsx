import type { ReactNode, ErrorInfo } from 'react'
import { AlertTriangle, RotateCcw, Home, RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { LANDING_ROUTE } from '@/Lib/Constants'

export interface ErrorFallbackProps {
  error?: Error | null
  errorInfo?: ErrorInfo | null
  resetErrorBoundary?: () => void
  title?: string
  message?: string
  extraAction?: ReactNode
}

export function ErrorFallback({
  error,
  errorInfo,
  resetErrorBoundary,
  title = 'Something went wrong',
  message = 'An unexpected application roadblock occurred while rendering this view. You can reload the page or return to the operations dashboard.',
  extraAction,
}: ErrorFallbackProps) {
  const handleGoDashboard = () => {
    if (resetErrorBoundary) {
      resetErrorBoundary()
    }
    window.location.href = LANDING_ROUTE
  }

  const handleReload = () => {
    window.location.reload()
  }

  const isDev = import.meta.env.DEV

  return (
    <div
      className="min-h-[460px] flex items-center justify-center p-6 bg-page text-text font-sans"
      role="alert"
      aria-live="assertive"
    >
      <div className="w-full max-w-[460px] bg-surface border border-border rounded-2xl p-7 sm:p-9 shadow-card text-center transition-all">
        {/* Soft Violet Icon Badge */}
        <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200/80 text-primary flex items-center justify-center mx-auto mb-3 shadow-2xs">
          <AlertTriangle className="w-5 h-5 text-primary" />
        </div>

        {/* Minimal Category Pill */}
        <div className="mb-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-primary border border-purple-200/70 tracking-wide uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            Application Error
          </span>
        </div>

        {/* Title and Message */}
        <div className="space-y-2 mb-6">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-text">
            {title}
          </h2>
          <p className="text-xs sm:text-[13px] text-text-muted leading-relaxed max-w-sm mx-auto">
            {message}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          {resetErrorBoundary ? (
            <Button
              type="button"
              variant="primary"
              onClick={resetErrorBoundary}
              className="w-full sm:w-auto px-4 py-2 text-xs font-semibold gap-1.5 shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={handleReload}
              className="w-full sm:w-auto px-4 py-2 text-xs font-semibold gap-1.5 shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Page</span>
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            onClick={handleGoDashboard}
            className="w-full sm:w-auto px-4 py-2 text-xs font-semibold gap-1.5 shadow-2xs border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Home className="w-3.5 h-3.5 text-slate-500" />
            <span>Go to Dashboard</span>
          </Button>

          {extraAction}
        </div>

        {/* Subtle Reload link */}
        <div className="pt-5 mt-6 border-t border-border flex items-center justify-center">
          <button
            type="button"
            onClick={handleReload}
            className="text-xs text-text-muted hover:text-text flex items-center gap-1.5 transition-colors cursor-pointer select-none"
          >
            <RotateCcw className="w-3 h-3 text-text-muted" />
            <span>Page still unresponsive? Hard reload</span>
          </button>
        </div>

        {/* Dev details */}
        {isDev && error && (
          <details className="mt-5 text-left text-xs border border-border/70 rounded-xl overflow-hidden bg-slate-50">
            <summary className="px-3 py-2 cursor-pointer font-medium text-text-muted hover:text-text select-none">
              Technical Details (Development Only)
            </summary>
            <div className="p-3 border-t border-border/70 font-mono text-[11px] overflow-x-auto text-slate-800 space-y-1">
              <p className="text-danger font-bold">{error.toString()}</p>
              {errorInfo?.componentStack && (
                <pre className="whitespace-pre-wrap text-text-muted text-[10.5px]">
                  {errorInfo.componentStack}
                </pre>
              )}
            </div>
          </details>
        )}
      </div>
    </div>
  )
}

export default ErrorFallback
