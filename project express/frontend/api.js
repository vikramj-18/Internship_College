const API_BASE_URL = '/api'

async function request(method, path, body, signal) {
  const options = {
    method,
    headers: { Accept: 'application/json' },
    credentials: 'include',
    signal,
  }

  if (body !== undefined) {
    if (body instanceof FormData) {
      options.body = body
    } else {
      options.headers['Content-Type'] = 'application/json'
      options.body = JSON.stringify(body)
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, options)
  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error(`API returned an unexpected content type (HTTP ${response.status}).`)
  }

  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.error ?? `API request failed with HTTP ${response.status}.`)
    error.status = response.status
    throw error
  }

  return data
}

export const api = {
  get: (path, { signal } = {}) => request('GET', path, undefined, signal),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
}

export const register = (credentials) => api.post('/auth/register', credentials)
export const login = (credentials) => api.post('/auth/login', credentials)
export const logout = () => api.post('/auth/logout', {})
export const getCurrentUser = () => api.get('/auth/me')
export const getActivity = (options) => api.get('/activity', options)
export const getChatMessages = (options) => api.get('/chat/messages', options)
export const getAdminUsers = () => api.get('/admin/users')
export const updateUserRole = (userId, role) => api.patch(`/admin/users/${userId}/role`, { role })
export const getTasks = (options) => api.get('/tasks', options)
export const summarizeTasks = () => api.post('/ai/tasks/summarize', {})
export const createTask = (task) => api.post('/tasks', task)
export const replaceTask = (taskId, task) => api.put(`/tasks/${taskId}`, task)
export const updateTask = (taskId, changes) => api.patch(`/tasks/${taskId}`, changes)
export const deleteTask = (taskId) => api.delete(`/tasks/${taskId}`)
export const getFiles = (options) => api.get('/files', options)
export const uploadFile = (fileData) => api.post('/files', fileData)
export const updateFile = (fileId, changes) => api.patch(`/files/${fileId}`, changes)
export const deleteFile = (fileId) => api.delete(`/files/${fileId}`)
