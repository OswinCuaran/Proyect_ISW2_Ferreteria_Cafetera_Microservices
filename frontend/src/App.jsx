import { useState } from 'react'
import { api, clearSession, getUser } from './api'
import Login from './pages/Login'
import Home from './pages/Home'
import Stock from './pages/Stock'
import Products from './pages/Products'
import Alerts from './pages/Alerts'
import Orders from './pages/Orders'
import Suppliers from './pages/Suppliers'
import Reports from './pages/Reports'
import Users from './pages/Users'

const ALL = ['ADMINISTRADOR', 'OPERADOR', 'VENDEDOR']
const PAGES = [
  { id: 'home', label: 'Inicio', roles: ALL, component: Home },
  { id: 'stock', label: 'Existencias', roles: ALL, component: Stock },
  { id: 'products', label: 'Productos', roles: ALL, component: Products },
  { id: 'alerts', label: 'Alertas', roles: ['ADMINISTRADOR', 'OPERADOR'], component: Alerts },
  { id: 'orders', label: 'Compras', roles: ['ADMINISTRADOR'], component: Orders },
  { id: 'suppliers', label: 'Proveedores', roles: ['ADMINISTRADOR'], component: Suppliers },
  { id: 'reports', label: 'Reportes', roles: ['ADMINISTRADOR'], component: Reports },
  { id: 'users', label: 'Usuarios', roles: ['ADMINISTRADOR'], component: Users },
]

export default function App() {
  const [user, setUser] = useState(getUser())
  const [page, setPage] = useState('home')
  if (!user) return <Login onLogin={setUser} />
  const pages = PAGES.filter((item) => item.roles.includes(user.role))
  const current = pages.find((item) => item.id === page) || pages[0]
  const Page = current.component

  async function logout() {
    await api('/logout', { method: 'POST' }).catch(() => null)
    clearSession()
    setUser(null)
    setPage('home')
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">FC</span>
          <strong>Ferretería Cafetera</strong>
        </div>
        <nav className="nav">
          {pages.map((item) => (
            <button key={item.id} className={item.id === current.id ? 'active' : ''} onClick={() => setPage(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="session">
          <span>{user.first_name}</span>
          <span className="pill">{user.role}</span>
          <button className="btn ghost" onClick={logout}>Salir</button>
        </div>
      </header>
      <main className="content">
        <Page user={user} />
      </main>
    </div>
  )
}
