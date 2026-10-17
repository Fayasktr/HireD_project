import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'
import { LANDING_ROUTE } from '@/lib/constants'

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-page flex flex-col items-center justify-center p-4 font-sans text-center">
      <div className="max-w-md w-full bg-surface p-8 rounded-2xl shadow-card border border-border space-y-4">
        <h1 className="text-4xl font-extrabold text-text">404</h1>
        <h2 className="text-lg font-semibold text-text">Page Not Found</h2>
        <p className="text-sm text-text-muted">
          The page you requested does not exist or has been moved.
        </p>
        <div className="pt-2">
          <Link to={LANDING_ROUTE}>
            <Button variant="primary">Return to Dashboard</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
