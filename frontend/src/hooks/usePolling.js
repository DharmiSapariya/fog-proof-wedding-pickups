import { useCallback, useEffect, useRef, useState } from 'react'

export function usePolling(loader, interval = 5000) {
  const [result, setResult] = useState(null)
  const [failure, setFailure] = useState(null)
  const lifecycle = useRef(null)
  const refresh = useCallback(() => {
    const context = lifecycle.current
    if (!context || context.closed) return Promise.resolve(null)
    if (context.request) return context.request
    const abort = new AbortController()
    context.abort = abort
    context.request = Promise.resolve()
      .then(() => loader(abort.signal))
      .then((value) => {
        if (!context.closed) {
          setResult({ loader, value })
          setFailure(null)
        }
        return value
      })
      .catch((error) => {
        if (!context.closed && error.name !== 'AbortError')
          setFailure({ loader, error })
        return null
      })
      .finally(() => {
        context.request = null
      })
    return context.request
  }, [loader])
  useEffect(() => {
    const context = { closed: false, request: null, abort: null }
    lifecycle.current = context
    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, interval)
    window.addEventListener('storage', refresh)
    return () => {
      context.closed = true
      context.abort?.abort()
      clearInterval(timer)
      window.removeEventListener('storage', refresh)
    }
  }, [refresh, interval])
  const data = result?.loader === loader ? result.value : null
  const error = failure?.loader === loader ? failure.error : null
  return { data, error, loading: !data && !error, refresh }
}
