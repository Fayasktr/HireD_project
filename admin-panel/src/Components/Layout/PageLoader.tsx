import { Spinner } from '@/Components/Ui'

export function PageLoader() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="flex flex-col items-center justify-center py-24 min-h-[50vh] text-text-muted"
    >
      <Spinner size="lg" className="text-primary mb-3" />
      <span className="text-xs font-semibold tracking-wide uppercase text-text-muted">
        Loading module...
      </span>
    </div>
  )
}
