import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/api'

type State<T> = {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Load-once-with-a-reload-handle hook.
 *
 * Deliberately small: no cache, no dedupe, no retry storm. It exists so screens
 * can say "show a spinner, show an error with a retry button, or show the data"
 * without each one reimplementing that state machine. A request that resolves
 * after the component unmounts, or after a newer request started, is ignored, so
 * a fast double-click cannot render stale data.
 */
export function useApi<T>(loader: () => Promise<T>, deps: unknown[] = [], options?: { refreshIntervalMs?: number }) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: null })
  const requestId = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const run = useCallback(async (background = false) => {
    const id = ++requestId.current
    setState(current => ({ ...current, loading: background && current.data !== null ? false : true, error: null }))
    try {
      const data = await loader()
      // Ignore anything that is no longer the newest request.
      if (!mounted.current || id !== requestId.current) return
      setState({ data, loading: false, error: null })
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return
      const message =
        error instanceof ApiError ? error.message : 'Something went wrong'
      setState(current => ({ data: background ? current.data : null, loading: false, error: message }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    void run()
  }, [run])

  useEffect(() => {
    const interval = options?.refreshIntervalMs
    if (!interval) return
    const refreshIfVisible = () => { if (document.visibilityState === 'visible') void run(true) }
    const timer = window.setInterval(refreshIfVisible, interval)
    window.addEventListener('focus', refreshIfVisible)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshIfVisible)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [run, options?.refreshIntervalMs])

  /** Apply a server-confirmed change locally without refetching everything. */
  const setData = useCallback((data: T) => {
    setState({ data, loading: false, error: null })
  }, [])

  const reload = useCallback(() => run(), [run])
  return { ...state, reload, setData }
}
