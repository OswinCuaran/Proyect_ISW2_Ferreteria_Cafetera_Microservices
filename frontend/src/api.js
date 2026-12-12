export function getUser() {
  const user = localStorage.getItem('user')
  return user ? JSON.parse(user) : null
}

export function saveSession(token, user) {
  localStorage.setItem('token', token)
  localStorage.setItem('user', JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' }
  const token = localStorage.getItem('token')
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const data = await response.json().catch(() => null)
  if (response.status === 401 && token) {
    clearSession()
    window.location.reload()
  }
  if (!response.ok) {
    const error = new Error(data?.message || 'No se pudo completar la operación')
    error.errors = data?.errors
    throw error
  }
  return data
}

export function money(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value || 0)
}

export function errorText(error) {
  if (!error.errors) return error.message
  const details = Object.values(error.errors).flat().join(' ')
  return `${error.message}. ${details}`
}
