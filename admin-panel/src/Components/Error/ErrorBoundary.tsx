import { Component, type ReactNode, type ErrorInfo } from 'react'
import { ErrorFallback, type ErrorFallbackProps } from './ErrorFallback'

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode | ((props: ErrorFallbackProps) => ReactNode)
  onError?: (error: Error, errorInfo: ErrorInfo) => void
  onReset?: () => void
  resetKeys?: unknown[]
}

export interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

const initialState: ErrorBoundaryState = {
  hasError: false,
  error: null,
  errorInfo: null,
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = initialState

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    }
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo })

    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo)
      } catch (err) {
        console.error('ErrorBoundary onError callback threw an error:', err)
      }
    }

    if (import.meta.env.DEV) {
      console.error('[HireD Admin ErrorBoundary Caught Error]:', error, errorInfo)
    }
  }

  public override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    const { hasError } = this.state
    const { resetKeys } = this.props

    if (hasError && resetKeys && prevProps.resetKeys) {
      const hasKeysChanged = resetKeys.some(
        (key, idx) => key !== prevProps.resetKeys?.[idx]
      )
      if (hasKeysChanged) {
        this.resetErrorBoundary()
      }
    }
  }

  public resetErrorBoundary = (): void => {
    if (this.props.onReset) {
      try {
        this.props.onReset()
      } catch (err) {
        console.error('ErrorBoundary onReset callback threw an error:', err)
      }
    }
    this.setState(initialState)
  }

  public override render(): ReactNode {
    const { hasError, error, errorInfo } = this.state
    const { children, fallback } = this.props

    if (hasError) {
      if (typeof fallback === 'function') {
        return fallback({
          error,
          errorInfo,
          resetErrorBoundary: this.resetErrorBoundary,
        })
      }

      if (fallback) {
        return fallback
      }

      return (
        <ErrorFallback
          error={error}
          errorInfo={errorInfo}
          resetErrorBoundary={this.resetErrorBoundary}
        />
      )
    }

    return children
  }
}

export default ErrorBoundary
