import { useCallback, useEffect, useState } from 'react'
import { ensureApiError } from '../api/errors'
import type { ApiError } from '../types/api'

interface ResourceState<T> {
  data: T | undefined
  error: ApiError | null
  loading: boolean
}

/**
 * Loads data once on mount, with reload and local replace.
 * `load` must be stable (a module-level function or a useCallback).
 */
export function useResource<T>(load: () => Promise<T>) {
  const [state, setState] = useState<ResourceState<T>>({ data: undefined, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ data, error: null, loading: false })
      },
      (error: unknown) => {
        if (!cancelled) setState((current) => ({ data: current.data, error: ensureApiError(error), loading: false }))
      },
    )
    return () => {
      cancelled = true
    }
  }, [load, version])

  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: null }))
    setVersion((v) => v + 1)
  }, [])

  /** Replaces the data without a request, e.g. with a fresher copy from a mutation. */
  const setData = useCallback((data: T) => setState({ data, error: null, loading: false }), [])

  return { ...state, reload, setData }
}
