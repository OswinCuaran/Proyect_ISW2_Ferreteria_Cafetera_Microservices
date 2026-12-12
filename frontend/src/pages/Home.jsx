import { useEffect, useState } from 'react'
import { api, money } from '../api'

export default function Home({ user }) {
  const [dashboard, setDashboard] = useState(null)
  const [warehouse, setWarehouse] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (user.role === 'ADMINISTRADOR') {
      api('/reportes/dashboard').then(setDashboard).catch((err) => setError(err.message))
    } else {
      api('/inventario/warehouses')
        .then((list) => setWarehouse(list.find((w) => w.id === user.warehouse_id)?.name || ''))
        .catch((err) => setError(err.message))
    }
  }, [user])

  return (
    <section>
      <h2>Hola, {user.first_name}</h2>
      {user.role === 'ADMINISTRADOR' ? (
        <p className="muted">Este es el estado general del inventario en las tres sedes.</p>
      ) : (
        <p className="muted">Trabajas como {user.role.toLowerCase()} en la {warehouse}.</p>
      )}
      {error && <p className="error">{error}</p>}
      {dashboard && (
        <div className="cards">
          <div className="card stat">
            <span>Valor del inventario</span>
            <strong>{money(dashboard.total_inventory_value)}</strong>
          </div>
          <div className="card stat">
            <span>Productos agotados</span>
            <strong>{dashboard.products_out_of_stock}</strong>
          </div>
          <div className="card stat">
            <span>Productos bajo el mínimo</span>
            <strong>{dashboard.products_below_minimum}</strong>
          </div>
          <div className="card stat">
            <span>Rotación promedio</span>
            <strong>{dashboard.average_rotation}</strong>
          </div>
        </div>
      )}
    </section>
  )
}
