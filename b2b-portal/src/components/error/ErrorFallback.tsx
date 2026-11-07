import React from 'react';
import { AlertCircle, RefreshCw, LayoutDashboard, RotateCcw } from 'lucide-react';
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
  title = 'Something Went Wrong',
  message = 'An unexpected error occurred while loading this view. Please try refreshing the page or head back to your operations dashboard.',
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
        {/* Top Row: Brand Primary Icon + Minimal Notice Badge */}
        <div className="error-fallback-header-row">
          <div className="error-fallback-icon-box" aria-hidden="true">
            <AlertCircle size={20} strokeWidth={2.2} />
          </div>

          <div className="error-fallback-badge">
            <span className="error-fallback-pulse-dot" />
            <span>Service Notice</span>
          </div>
        </div>

        {/* Heading & Context Message */}
        <h2 className="error-fallback-title">{title}</h2>
        <p className="error-fallback-desc">{message}</p>

        {/* Action Buttons: Clear Minimal Visual Hierarchy */}
        <div className="error-fallback-actions-row">
          <button
            type="button"
            onClick={handleNavigateHome}
            className="error-fallback-btn-secondary"
          >
            <LayoutDashboard size={14} />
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
              <span>Try Again</span>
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
