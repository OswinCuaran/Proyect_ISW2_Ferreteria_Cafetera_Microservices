import { useEffect, useState } from 'react'
import { api, errorText, money } from '../api'

const STATUS = {
  BORRADOR: 'Borrador',
  ENVIADA: 'Enviada',
  RECIBIDA_PARCIAL: 'Recibida parcial',
  RECIBIDA: 'Recibida',
  CANCELADA: 'Cancelada',
}
const EMPTY = { supplier_id: '', destination_warehouse_id: '', product_id: '', quantity_ordered: '', unit_price: '' }

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [products, setProducts] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function load() {
    api('/compras/orders').then(setOrders).catch((err) => setError(err.message))
  }

  useEffect(() => {
    load()
    api('/proveedores?is_active=true').then(setSuppliers).catch((err) => setError(err.message))
    api('/inventario/warehouses?is_active=true').then(setWarehouses).catch((err) => setError(err.message))
    api('/catalogo/products?is_active=true').then(setProducts).catch((err) => setError(err.message))
  }, [])

  async function run(request) {
    setError('')
    setMessage('')
    try {
      const data = await request()
      setMessage(data.message)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    run(async () => {
      const data = await api('/compras/orders', {
        method: 'POST',
        body: {
          supplier_id: Number(form.supplier_id),
          destination_warehouse_id: Number(form.destination_warehouse_id),
          items: [{ product_id: Number(form.product_id), quantity_ordered: Number(form.quantity_ordered), unit_price: Number(form.unit_price) }],
        },
      })
      setForm(EMPTY)
      return data
    })
  }

  const send = (order) => run(() => api(`/compras/orders/${order.id}/status`, { method: 'PATCH', body: { status: 'ENVIADA' } }))
  const receive = (order) => run(() => api(`/compras/orders/${order.id}/receptions`, {
    method: 'POST',
    body: { items: order.items.filter((i) => i.quantity_pending > 0).map((i) => ({ product_id: i.product_id, quantity_received: i.quantity_pending })) },
  }))

  const supplierName = (id) => suppliers.find((s) => s.id === id)?.legal_name || `Proveedor ${id}`
  const warehouseName = (id) => warehouses.find((w) => w.id === id)?.name || `Bodega ${id}`

  return (
    <section>
      <h2>Órdenes de compra</h2>
      <p className="muted">Al recibir una orden, cada producto entra al stock de su bodega en Inventario.</p>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
      <div className="grid wide">
        <div className="card">
          <table>
            <thead>
              <tr><th>Número</th><th>Proveedor</th><th>Bodega</th><th>Estado</th><th>Total</th><th></th></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.number}</td>
                  <td>{supplierName(o.supplier_id)}</td>
                  <td>{warehouseName(o.destination_warehouse_id)}</td>
                  <td><span className={`status ${o.status.toLowerCase()}`}>{STATUS[o.status]}</span></td>
                  <td>{money(o.total)}</td>
                  <td>
                    {o.status === 'BORRADOR' && <button className="btn small" onClick={() => send(o)}>Enviar</button>}
                    {['ENVIADA', 'RECIBIDA_PARCIAL'].includes(o.status) && <button className="btn small" onClick={() => receive(o)}>Recibir todo</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="card form" onSubmit={handleSubmit}>
          <h3>Nueva orden</h3>
          <label>
            Proveedor
            <select value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} required>
              <option value="">Selecciona</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.legal_name}</option>)}
            </select>
          </label>
          <label>
            Bodega de destino
            <select value={form.destination_warehouse_id} onChange={(e) => setForm({ ...form, destination_warehouse_id: e.target.value })} required>
              <option value="">Selecciona</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label>
            Producto
            <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} required>
              <option value="">Selecciona</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
            </select>
          </label>
          <label>Cantidad<input type="number" min="1" value={form.quantity_ordered} onChange={(e) => setForm({ ...form, quantity_ordered: e.target.value })} required /></label>
          <label>Precio unitario<input type="number" min="0" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} required /></label>
          <button className="btn">Crear orden</button>
        </form>
      </div>
    </section>
  )
}
