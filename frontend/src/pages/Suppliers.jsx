import { useEffect, useState } from 'react'
import { api, errorText } from '../api'

const EMPTY = { nit: '', person_type: 'JURIDICA', legal_name: '', phone: '', email: '', address: '', city: '', delivery_days: 3 }

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function load() {
    api('/proveedores').then(setSuppliers).catch((err) => setError(err.message))
  }

  useEffect(load, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const data = await api('/proveedores', { method: 'POST', body: { ...form, delivery_days: Number(form.delivery_days) } })
      setMessage(data.message)
      setForm(EMPTY)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function deactivate(supplier) {
    setError('')
    try {
      const data = await api(`/proveedores/${supplier.id}/deactivate`, { method: 'PATCH' })
      setMessage(data.message)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  const field = (name, label, type = 'text') => (
    <label>{label}<input type={type} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required /></label>
  )

  return (
    <section>
      <h2>Proveedores</h2>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
      <div className="grid wide">
        <div className="card">
          <table>
            <thead>
              <tr><th>NIT</th><th>Razón social</th><th>Ciudad</th><th>Teléfono</th><th>Entrega</th><th>Estado</th><th></th></tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.nit}</td>
                  <td>{s.legal_name}</td>
                  <td>{s.city}</td>
                  <td>{s.phone}</td>
                  <td>{s.delivery_days} días</td>
                  <td>{s.is_active ? 'Activo' : 'De baja'}</td>
                  <td>{s.is_active && <button className="btn small ghost" onClick={() => deactivate(s)}>Dar de baja</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="card form" onSubmit={handleSubmit}>
          <h3>Nuevo proveedor</h3>
          {field('nit', 'NIT')}
          <label>
            Tipo de persona
            <select value={form.person_type} onChange={(e) => setForm({ ...form, person_type: e.target.value })}>
              <option value="JURIDICA">Jurídica</option>
              <option value="NATURAL">Natural</option>
            </select>
          </label>
          {field('legal_name', 'Razón social')}
          {field('phone', 'Teléfono')}
          {field('email', 'Correo', 'email')}
          {field('address', 'Dirección')}
          {field('city', 'Ciudad')}
          {field('delivery_days', 'Días de entrega', 'number')}
          <button className="btn">Guardar proveedor</button>
        </form>
      </div>
    </section>
  )
}
