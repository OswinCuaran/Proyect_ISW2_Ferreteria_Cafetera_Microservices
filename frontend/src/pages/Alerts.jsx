import { useEffect, useState } from 'react'
import { api } from '../api'

export default function Alerts() {
  const [rows, setRows] = useState([])
  const [products, setProducts] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    api('/inventario/stock/below-minimum').then(setRows).catch((err) => setError(err.message))
    api('/catalogo/products')
      .then((list) => setProducts(Object.fromEntries(list.map((p) => [p.id, p]))))
      .catch((err) => setError(err.message))
  }, [])

  return (
    <section>
      <h2>Alertas de stock bajo</h2>
      <p className="muted">Productos que quedaron por debajo del stock mínimo configurado en su bodega.</p>
      {error && <p className="error">{error}</p>}
      <div className="card">
        {rows.length === 0 ? (
          <p className="muted">No hay productos por debajo del mínimo.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Bodega</th><th>Producto</th><th>Cantidad</th><th>Mínimo</th><th>Faltan</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.warehouse_id}-${r.product_id}`} className="low">
                  <td>{r.warehouse}</td>
                  <td>{products[r.product_id] ? `${products[r.product_id].code} - ${products[r.product_id].name}` : `Producto ${r.product_id}`}</td>
                  <td>{r.quantity}</td>
                  <td>{r.minimum_stock}</td>
                  <td>{Math.round((r.minimum_stock - r.quantity) * 1000) / 1000}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
