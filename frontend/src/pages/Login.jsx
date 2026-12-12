import { useState } from 'react'
import { api, saveSession } from '../api'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await api('/login', { method: 'POST', body: { email, password } })
      saveSession(data.token, data.user)
      onLogin(data.user)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={handleSubmit}>
        <div className="brand">
          <span className="logo">FC</span>
          <div>
            <h1>Ferretería Cafetera</h1>
            <p className="muted">Sistema de gestión de inventarios</p>
          </div>
        </div>
        <label>
          Correo
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Contraseña
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={loading}>{loading ? 'Ingresando...' : 'Iniciar sesión'}</button>
      </form>
    </div>
  )
}
