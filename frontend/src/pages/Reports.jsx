import { useEffect, useState } from 'react'
import { api, money } from '../api'

function lastDays(days) {
  const to = new Date()
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000)
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }
}

export default function Reports() {
  const [valuation, setValuation] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [rotation, setRotation] = useState(null)
  const [warehouses, setWarehouses] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const { from, to } = lastDays(30)
    api('/reportes/valuation').then(setValuation).catch((err) => setError(err.message))
    api('/reportes/suggestions').then(setSuggestions).catch((err) => setError(err.message))
    api(`/reportes/rotation?from=${from}&to=${to}`).then(setRotation).catch((err) => setError(err.message))
    api('/inventario/warehouses').then(setWarehouses).catch((err) => setError(err.message))
  }, [])

  return (
    <section>
      <h2>Reportes</h2>
      {error && <p className="error">{error}</p>}
      <div className="grid">
        <div className="card">
          <h3>Valor del inventario</h3>
          {valuation && (
            <>
              <p className="big">{money(valuation.total_value)}</p>
              <table>
                <thead><tr><th>Bodega</th><th>Valor</th></tr></thead>
                <tbody>
                  {valuation.by_warehouse.map((w) => (
                    <tr key={w.warehouse_id}><td>{w.warehouse}</td><td>{money(w.value)}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
        <div className="card">
          <h3>Rotación de los últimos 30 días</h3>
          {rotation && (
            <table>
              <thead><tr><th>Mayor rotación</th><th>Vendidas</th><th>Índice</th></tr></thead>
              <tbody>
                {rotation.highest_rotation.map((p) => (
                  <tr key={p.product_id}><td>{p.name}</td><td>{p.units_sold}</td><td>{p.rotation_index}</td></tr>
                ))}
                {rotation.highest_rotation.length === 0 && <tr><td colSpan="3" className="muted">Todavía no hay ventas en el periodo</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="card">
        <h3>Sugerencias de reabastecimiento</h3>
        {suggestions.length === 0 ? (
          <p className="muted">Por ahora no hay productos que necesiten reabastecerse.</p>
        ) : (
          <table>
            <thead><tr><th>Producto</th><th>Bodega</th><th>Cantidad sugerida</th><th>Pedir antes del</th><th>Temporada</th></tr></thead>
            <tbody>
              {suggestions.map((s) => (
                <tr key={`${s.product_id}-${s.warehouse_id}`}>
                  <td>{s.name}</td>
                  <td>{warehouses.find((w) => w.id === s.warehouse_id)?.name || s.warehouse_id}</td>
                  <td>{s.suggested_quantity}</td>
                  <td>{s.suggested_date}</td>
                  <td>{s.season || 'Normal'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
