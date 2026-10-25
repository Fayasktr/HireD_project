import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { Alert } from '@/Components/Ui/Alert'
import { SESSION_EXPIRED_MESSAGE } from '../Services/SessionExpirationManager'

export function SessionExpirationBanner() {
  const isVisible = useAuthStore((state) => state.sessionExpiredWarning)
  const message = useAuthStore((state) => state.expirationWarningMessage) || SESSION_EXPIRED_MESSAGE

  if (!isVisible) {
    return null
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="session-expiration-banner"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-lg px-4 pointer-events-auto"
    >
      <Alert
        variant="warning"
        className="shadow-2xl border-warning-border bg-warning-bg text-warning-text font-medium text-center justify-center py-3.5"
      >
        {message}
      </Alert>
    </div>
  )
}
