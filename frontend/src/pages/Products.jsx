import { useEffect, useState } from 'react'
import { api, errorText, money } from '../api'

const UNITS = ['UNIDAD', 'PAR', 'CAJA', 'METRO', 'ROLLO', 'KILOGRAMO', 'BULTO', 'LITRO', 'GALON']
const EMPTY = { code: '', name: '', category_id: '', supplier_id: '', unit_of_measure: 'UNIDAD', sale_price: '' }

export default function Products({ user }) {
  const isAdmin = user.role === 'ADMINISTRADOR'
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function load(text = search) {
    const query = text ? `?search=${encodeURIComponent(text)}` : ''
    api(`/catalogo/products${query}`).then(setProducts).catch((err) => setError(err.message))
  }

  useEffect(() => {
    load('')
    if (isAdmin) {
      api('/catalogo/categories').then(setCategories).catch((err) => setError(err.message))
      api('/proveedores?is_active=true').then(setSuppliers).catch((err) => setError(err.message))
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const data = await api('/catalogo/products', {
        method: 'POST',
        body: { ...form, category_id: Number(form.category_id), supplier_id: Number(form.supplier_id), sale_price: Number(form.sale_price) },
      })
      setMessage(data.message)
      setForm(EMPTY)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function deactivate(product) {
    setError('')
    try {
      const data = await api(`/catalogo/products/${product.id}/deactivate`, { method: 'PATCH' })
      setMessage(data.message)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <section>
      <h2>Productos</h2>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); load() }}>
        <input placeholder="Buscar por nombre o código" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn">Buscar</button>
      </form>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
      <div className={isAdmin ? 'grid wide' : ''}>
        <div className="card">
          <table>
            <thead>
              <tr><th>Código</th><th>Nombre</th><th>Categoría</th><th>Unidad</th><th>Precio</th><th>Estado</th>{isAdmin && <th></th>}</tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.code}</td>
                  <td>{p.name}</td>
                  <td>{p.category}</td>
                  <td>{p.unit_of_measure}</td>
                  <td>{money(p.sale_price)}</td>
                  <td>{p.is_active ? 'Activo' : 'De baja'}</td>
                  {isAdmin && <td>{p.is_active && <button className="btn small ghost" onClick={() => deactivate(p)}>Dar de baja</button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isAdmin && (
          <form className="card form" onSubmit={handleSubmit}>
            <h3>Nuevo producto</h3>
            <label>Código<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></label>
            <label>Nombre<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>
              Categoría
              <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
                <option value="">Selecciona</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>
              Proveedor
              <select value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} required>
                <option value="">Selecciona</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.legal_name}</option>)}
              </select>
            </label>
            <label>
              Unidad de medida
              <select value={form.unit_of_measure} onChange={(e) => setForm({ ...form, unit_of_measure: e.target.value })}>
                {UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
            <label>Precio de venta<input type="number" min="0" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} required /></label>
            <button className="btn">Guardar producto</button>
          </form>
        )}
      </div>
    </section>
  )
}
