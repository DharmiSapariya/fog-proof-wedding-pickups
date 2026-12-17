const apiUrl = import.meta.env.VITE_API_URL ?? ''

export function apiRequest(path, options = {}) {
  const baseUrl = apiUrl.replace(/\/+$/, '')
  const endpoint = path.startsWith('/') ? path : `/${path}`
  return fetch(`${baseUrl}${endpoint}`, options)
}
