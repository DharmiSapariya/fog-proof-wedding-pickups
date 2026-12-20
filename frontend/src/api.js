export const usesMocks = import.meta.env.VITE_USE_SAMPLES === 'true'
const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(path, options = {}) {
  if (usesMocks) {
    const { mockRequest } = await import('./mock-api.js')
    return mockRequest(path, options)
  }
  if (!apiUrl)
    throw new ApiError(
      'The API address is missing. Set VITE_API_URL and restart the frontend.',
      0,
    )
  let response
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...options,
      signal: AbortSignal.any([
        AbortSignal.timeout(15000),
        ...(options.signal ? [options.signal] : []),
      ]),
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(
      'Could not reach the pickup service. Check your connection and try again.',
      0,
    )
  }
  let data
  try {
    data = await response.json()
  } catch {
    throw new ApiError(
      'The pickup service returned an unreadable response. Try again.',
      response.status,
    )
  }
  if (!response.ok)
    throw new ApiError(
      data.error || `The request failed (${response.status}). Try again.`,
      response.status,
    )
  return data
}

const post = (path, body) =>
  apiRequest(path, {
    method: 'POST',
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
export const api = {
  board: (signal) => apiRequest('/board', { signal }),
  driver: (id, signal) =>
    apiRequest(`/drivers/${encodeURIComponent(id)}`, { signal }),
  delay: (guestId, delayMinutes) => post('/delays', { guestId, delayMinutes }),
  approve: (id) => post(`/plans/${encodeURIComponent(id)}/approve`),
  editPlan: (id, body) =>
    apiRequest(`/plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  replan: () => post('/plans/replan'),
  start: (id) => post(`/trips/${encodeURIComponent(id)}/start`),
  replay: (trainNumber, delayMinutes) =>
    post('/demo/replay', { trainNumber, delayMinutes }),
  reset: () => post('/demo/reset'),
}
