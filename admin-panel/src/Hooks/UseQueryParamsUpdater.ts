import { useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Wraps `useSearchParams` with a synchronous ref so multiple updates
 * in the same event handler compose instead of overwriting each other.
 */
export function useQueryParamsUpdater() {
  const [searchParams, setSearchParams] = useSearchParams()
  const latestRef = useRef(searchParams)

  useEffect(() => {
    latestRef.current = searchParams
  }, [searchParams])

  const updateParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      const next = new URLSearchParams(latestRef.current)
      mutate(next)
      latestRef.current = next
      setSearchParams(next, { replace: true })
    },
    [setSearchParams]
  )

  return [searchParams, updateParams] as const
}
