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
      className="min-h-[400px] flex items-center justify-center p-6 bg-page text-foreground font-sans"
      role="alert"
      aria-live="assertive"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Header with Icon and Badge */}
        <div className="flex items-center justify-between gap-4">
          <div className="w-12 h-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0 border border-destructive/20">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-destructive/10 text-destructive border border-destructive/20 uppercase tracking-wider">
            Application Error
          </span>
        </div>

        {/* Title and Message */}
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-sm text-foreground-muted leading-relaxed">
            {message}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
          {resetErrorBoundary ? (
            <Button
              type="button"
              variant="primary"
              onClick={resetErrorBoundary}
              className="flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={handleReload}
              className="flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Page</span>
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            onClick={handleGoDashboard}
            className="flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Go to Dashboard</span>
          </Button>

          {extraAction}
        </div>

        {/* Subtle Reload link */}
        <div className="pt-2 border-t border-border/60">
          <button
            type="button"
            onClick={handleReload}
            className="text-xs text-foreground-muted hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Page still unresponsive? Hard reload the application</span>
          </button>
        </div>

        {/* Dev details */}
        {isDev && error && (
          <details className="mt-4 pt-4 border-t border-border text-xs text-foreground-muted">
            <summary className="cursor-pointer font-medium hover:text-foreground">
              Error Details (Development Only)
            </summary>
            <div className="mt-2 p-3 bg-surface-muted rounded-lg font-mono text-[11px] overflow-x-auto space-y-1">
              <p className="text-destructive font-bold">{error.toString()}</p>
              {errorInfo?.componentStack && (
                <pre className="whitespace-pre-wrap text-foreground-muted">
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
