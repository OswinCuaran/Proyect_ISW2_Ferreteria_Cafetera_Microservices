import { useEffect, useState } from 'react'
import { api, errorText } from '../api'

const TYPES = [
  { value: 'SALIDA_VENTA_MOSTRADOR', label: 'Venta en mostrador', route: 'exits', roles: ['ADMINISTRADOR', 'OPERADOR', 'VENDEDOR'] },
  { value: 'SALIDA_VENTA_MAYORISTA', label: 'Venta mayorista', route: 'exits', roles: ['ADMINISTRADOR', 'OPERADOR', 'VENDEDOR'] },
  { value: 'ENTRADA_COMPRA', label: 'Entrada por compra', route: 'entries', roles: ['ADMINISTRADOR', 'OPERADOR'] },
]

export default function Stock({ user }) {
  const [products, setProducts] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [productId, setProductId] = useState('')
  const [stock, setStock] = useState(null)
  const types = TYPES.filter((t) => t.roles.includes(user.role))
  const [form, setForm] = useState({ type: types[0].value, warehouse_id: user.warehouse_id || '', quantity: 1, reference: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api('/catalogo/products?is_active=true').then(setProducts).catch((err) => setError(err.message))
    api('/inventario/warehouses?is_active=true').then(setWarehouses).catch((err) => setError(err.message))
  }, [])

  function fetchStock(id) {
    api(`/inventario/stock/${id}`).then(setStock).catch((err) => setError(err.message))
  }

  function selectProduct(id) {
    setProductId(id)
    setStock(null)
    setMessage('')
    if (id) fetchStock(id)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const type = TYPES.find((t) => t.value === form.type)
    const body = {
      type: form.type,
      product_id: Number(productId),
      warehouse_id: Number(form.warehouse_id),
      quantity: Number(form.quantity),
    }
    if (type.route === 'entries' && form.reference) body.reference = form.reference
    try {
      const data = await api(`/inventario/movements/${type.route}`, { method: 'POST', body })
      setMessage(`${data.message}. Nuevo saldo: ${data.movement.resulting_balance}`)
      fetchStock(productId)
    } catch (err) {
      setError(errorText(err))
    }
  }

  const isEntry = TYPES.find((t) => t.value === form.type)?.route === 'entries'

  return (
    <section>
      <h2>Existencias</h2>
      <p className="muted">Consulta cuánto hay de un producto en cada sede y registra ventas o entradas.</p>
      <label className="inline">
        Producto
        <select value={productId} onChange={(e) => selectProduct(e.target.value)}>
          <option value="">Selecciona un producto</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
          ))}
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
      {stock && (
        <div className="grid">
          <div className="card">
            <h3>Disponibilidad</h3>
            <table>
              <thead>
                <tr><th>Bodega</th><th>Cantidad</th><th>Mínimo</th></tr>
              </thead>
              <tbody>
                {stock.warehouses.map((w) => (
                  <tr key={w.warehouse_id} className={w.minimum_stock > 0 && w.quantity < w.minimum_stock ? 'low' : ''}>
                    <td>{w.warehouse}</td>
                    <td>{w.quantity}</td>
                    <td>{w.minimum_stock}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td>Total</td><td>{stock.total}</td><td></td></tr>
              </tfoot>
            </table>
          </div>
          <form className="card form" onSubmit={handleSubmit}>
            <h3>Registrar movimiento</h3>
            <label>
              Tipo
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label>
              Bodega
              <select value={form.warehouse_id} disabled={user.role !== 'ADMINISTRADOR'} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })} required>
                <option value="">Selecciona una bodega</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </label>
            <label>
              Cantidad
              <input type="number" min="0.001" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
            </label>
            {isEntry && (
              <label>
                Factura o referencia
                <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </label>
            )}
            <button className="btn">Registrar</button>
          </form>
        </div>
      )}
    </section>
  )
}
