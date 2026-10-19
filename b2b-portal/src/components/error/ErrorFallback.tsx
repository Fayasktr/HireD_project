import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, Home, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { ROUTES } from '../../routes/paths';

export interface ErrorFallbackProps {
  error?: Error | null;
  errorInfo?: React.ErrorInfo | null;
  resetErrorBoundary?: () => void;
  title?: string;
  message?: string;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  error,
  errorInfo,
  resetErrorBoundary,
  title = 'Fleet Engine Stalled: Unexpected Exception',
  message = 'The B2B Partner Portal encountered an unexpected engine stall while navigating this fleet view. You can restart the ignition or safely return to the fleet operations hub.',
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyDiagnostics = async () => {
    const errorString = [
      `Timestamp: ${new Date().toISOString()}`,
      `URL: ${typeof window !== 'undefined' ? window.location.href : 'N/A'}`,
      `Error: ${error?.name}: ${error?.message}`,
      `Stack Trace:\n${error?.stack || 'No stack trace available'}`,
      errorInfo?.componentStack ? `Component Stack:\n${errorInfo.componentStack}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(errorString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback if clipboard API is restricted
    }
  };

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
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50 font-sans relative overflow-hidden"
      style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden z-10">
        {/* Header Ribbon */}
        <div className="bg-rose-50/80 border-b border-rose-100 p-6 sm:p-7 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-xs border border-rose-200/60">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-rose-700 bg-rose-100/90 border border-rose-200/60 px-2.5 py-0.5 rounded-full mb-1.5">
              Fleet Engine Check &bull; Runtime Exception
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {resetErrorBoundary && (
              <button
                type="button"
                onClick={resetErrorBoundary}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 shadow-md hover:shadow-lg transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Restart Ignition (Try Again)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNavigateHome}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition cursor-pointer"
            >
              <Home className="w-4 h-4 text-slate-500" />
              <span>Return to Fleet Hub</span>
            </button>

            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition cursor-pointer ml-auto"
            >
              <span>Reload page</span>
            </button>
          </div>

          {/* Technical Diagnostics Accordion */}
          <div className="border border-slate-200 rounded-xl overflow-hidden mt-6">
            <button
              type="button"
              onClick={() => setShowDetails(!showDetails)}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 text-left transition cursor-pointer"
            >
              <span className="text-xs font-semibold text-slate-700">
                Technical Diagnostic Details
              </span>
              <span className="text-slate-400">
                {showDetails ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {showDetails && (
              <div className="p-4 bg-slate-900 text-slate-200 text-xs font-mono space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400 text-[11px]">
                    Error trace for HireD support engineering
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDiagnostics}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-sans font-medium transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Details</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 text-[11px] leading-relaxed select-all">
                  {error && (
                    <div className="text-rose-400 font-bold">
                      {error.name}: {error.message}
                    </div>
                  )}
                  {error?.stack && (
                    <pre className="text-slate-400 whitespace-pre-wrap break-all font-mono">
                      {error.stack}
                    </pre>
                  )}
                  {errorInfo?.componentStack && (
                    <div className="pt-2 border-t border-slate-800">
                      <div className="text-slate-400 font-semibold mb-1">
                        Component Stack:
                      </div>
                      <pre className="text-slate-400 whitespace-pre-wrap break-all font-mono">
                        {errorInfo.componentStack}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Support Info */}
        <div className="bg-slate-50 border-t border-slate-100 px-6 py-3.5 text-center text-xs text-slate-500">
          Need operational assistance? Contact HireD corporate desk at{' '}
          <a
            href="mailto:support@hired.com"
            className="text-indigo-600 font-medium hover:underline"
          >
            support@hired.com
          </a>
        </div>
      </div>
    </div>
  );
};

export default ErrorFallback;
