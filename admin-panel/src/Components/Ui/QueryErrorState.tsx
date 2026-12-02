import React from 'react'
import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from './Button'

interface QueryErrorStateProps {
  title?: string
  message?: string
  onRetry?: () => void
  compact?: boolean
}

export const QueryErrorState: React.FC<QueryErrorStateProps> = ({
  title = 'Failed to load data',
  message = 'Something went wrong while fetching records. Please try again.',
  onRetry,
  compact = false,
}) => {
  if (compact) {
    return (
      <div
        role="alert"
        className="py-8 px-4 text-center text-xs flex flex-col items-center justify-center gap-2"
      >
        <AlertCircle className="w-6 h-6 text-rose-500" />
        <p className="font-semibold text-foreground">{title}</p>
        <p className="text-[11px] text-foreground-muted">{message}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-1 h-7 text-xs">
            <RotateCcw className="w-3 h-3 mr-1" />
            Retry
          </Button>
        )}
      </div>
    )
  }

  return (
    <div
      role="alert"
      className="bg-surface border border-rose-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-3 shadow-2xs"
    >
      <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
        <AlertCircle className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-bold text-text">{title}</h3>
        <p className="text-xs text-text-muted">{message}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="text-xs">
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
          Retry
        </Button>
      )}
    </div>
  )
}
