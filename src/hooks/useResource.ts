import { useCallback, useEffect, useState } from 'react'
import { ensureApiError } from '../api/errors'
import type { ApiError } from '../types/api'

interface ResourceState<T> {
  data: T | undefined
  error: ApiError | null
  loading: boolean
  /** The loader that produced this state; a different one means a new request is under way. */
  source: (() => Promise<T>) | null
}

/**
 * Loads data on mount, and again whenever `load` changes (e.g. a
 * useCallback that depends on a filter). Offers reload and local replace.
 * `load` must be stable between renders (module-level or useCallback).
 * While a new loader runs, the previous data stays available.
 */
export function useResource<T>(load: () => Promise<T>) {
  const [state, setState] = useState<ResourceState<T>>({ data: undefined, error: null, loading: true, source: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ data, error: null, loading: false, source: load })
      },
      (error: unknown) => {
        if (!cancelled) setState((current) => ({ data: current.data, error: ensureApiError(error), loading: false, source: load }))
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
  const setData = useCallback((data: T) => setState({ data, error: null, loading: false, source: load }), [load])

  return {
    data: state.data,
    error: state.source === load ? state.error : null,
    loading: state.loading || state.source !== load,
    reload,
    setData,
  }
}
