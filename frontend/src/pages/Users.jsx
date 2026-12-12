import { useEffect, useState } from 'react'
import { api, errorText } from '../api'

export default function Users({ user }) {
  const [users, setUsers] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function load() {
    api('/users').then(setUsers).catch((err) => setError(err.message))
  }

  useEffect(() => {
    load()
    api('/inventario/warehouses').then(setWarehouses).catch((err) => setError(err.message))
  }, [])

  async function toggle(target) {
    setError('')
    const action = target.is_active ? 'deactivate' : 'activate'
    try {
      const data = await api(`/users/${target.id}/${action}`, { method: 'PATCH' })
      setMessage(data.message)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  const warehouseName = (id) => warehouses.find((w) => w.id === id)?.name || 'Todas las bodegas'

  return (
    <section>
      <h2>Usuarios</h2>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
      <div className="card">
        <table>
          <thead>
            <tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Bodega</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.first_name} {u.last_name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{warehouseName(u.warehouse_id)}</td>
                <td>{u.is_active ? 'Activo' : 'Inactivo'}</td>
                <td>
                  {u.id !== user.id && (
                    <button className="btn small ghost" onClick={() => toggle(u)}>{u.is_active ? 'Desactivar' : 'Activar'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
