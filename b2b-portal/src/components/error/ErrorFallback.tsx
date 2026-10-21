import React from 'react';
import { CarFront, RefreshCw, Home, RotateCcw } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import '../dashboard/dashboard.css';

export interface ErrorFallbackProps {
  error?: Error | null;
  errorInfo?: React.ErrorInfo | null;
  resetErrorBoundary?: () => void;
  title?: string;
  message?: string;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  resetErrorBoundary,
  title = 'An Unexpected Roadblock Occurred',
  message = 'An unexpected accident occurred within the application while loading this page. Please wait a moment and try again, refresh the page, or return to your operations dashboard.',
}) => {
  const handleNavigateHome = () => {
    if (resetErrorBoundary) {
      resetErrorBoundary();
    }
    window.location.href = ROUTES.DASHBOARD;
  };

  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div className="error-fallback-backdrop">
      <div className="error-fallback-card" role="alert" aria-live="assertive">
        {/* Top Row: Brand Transport Icon + Application Error Badge */}
        <div className="error-fallback-header-row">
          <div className="error-fallback-icon-box" aria-hidden="true">
            <CarFront size={22} strokeWidth={2.2} />
          </div>

          <div className="error-fallback-badge">
            <span className="error-fallback-pulse-dot" />
            <span>Application Error</span>
          </div>
        </div>

        {/* Heading & Context Message */}
        <h2 className="error-fallback-title">{title}</h2>
        <p className="error-fallback-desc">{message}</p>

        {/* Action Buttons: Clear Visual Hierarchy */}
        <div className="error-fallback-actions-row">
          <button
            type="button"
            onClick={handleNavigateHome}
            className="error-fallback-btn-secondary"
          >
            <Home size={14} />
            <span>Go to Dashboard</span>
          </button>

          {resetErrorBoundary ? (
            <button
              type="button"
              onClick={resetErrorBoundary}
              className="error-fallback-btn-primary"
            >
              <RefreshCw size={14} />
              <span>Try Again</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReload}
              className="error-fallback-btn-primary"
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          )}
        </div>

        {/* Subtle Tertiary Link */}
        <button
          type="button"
          onClick={handleReload}
          className="error-fallback-reload-link"
        >
          <RotateCcw size={12} />
          <span>Page not responding? Reload application</span>
        </button>
      </div>
    </div>
  );
};

export default ErrorFallback;
