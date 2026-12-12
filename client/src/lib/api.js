const API_ERROR_FALLBACK = 'The request could not be completed.'
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
const API_BASE_URL = configuredApiBaseUrl
  ? (/^https?:\/\//i.test(configuredApiBaseUrl) ? configuredApiBaseUrl : `https://${configuredApiBaseUrl}`).replace(/\/+$/, '')
  : ''

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiRequest(path, token, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${token}` }
  const options = { method, headers }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options)
  } catch {
    throw new ApiError('Could not reach ClientFlow. Check that the backend is running.', 0, 'NETWORK_ERROR')
  }

  if (response.status === 204) return null

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(API_ERROR_FALLBACK, response.status, 'INVALID_RESPONSE')
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || API_ERROR_FALLBACK,
      response.status,
      payload?.error?.code,
    )
  }

  return payload
}

export async function loadWorkspace(token) {
  const [projects, tasks, deliverables] = await Promise.all([
    apiRequest('/api/projects', token),
    apiRequest('/api/tasks', token),
    apiRequest('/api/deliverables', token),
  ])
  return { projects, tasks, deliverables }
}
