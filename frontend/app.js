/* Ferretería Cafetera – interfaz web.
   Habla SOLO con el API Gateway (/api). nginx reenvía /api/ al Gateway, por eso no hace falta CORS. */
'use strict';

const API = '/api';
const $ = (id) => document.getElementById(id);

/* ---------- Nombres de campos que espera cada servicio (guía de integración: inglés + snake_case) ----------
   Si un servicio usa otro nombre, se cambia SOLO aquí. */
const F = {
  supplier: ['nit', 'person_type', 'legal_name', 'trade_name', 'phone', 'email', 'address', 'city', 'delivery_days'],
  product: { code: 'code', name: 'name', description: 'description', category: 'category_id',
             supplier: 'supplier_id', unit: 'unit_of_measure', price: 'sale_price' },
};
const UNITS = ['UNIDAD', 'PAR', 'CAJA', 'METRO', 'ROLLO', 'KILOGRAMO', 'BULTO', 'LITRO', 'GALON'];

/* ---------- Sesión (sessionStorage con respaldo en memoria) ---------- */
const mem = {};
const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
  clear() { ['token', 'user'].forEach((k) => { try { sessionStorage.removeItem(k); } catch (e) {} delete mem[k]; }); },
};
let user = null;

/* ---------- Cliente HTTP ---------- */
async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  const token = session.get('token');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw { status: 0, code: 'SIN_CONEXION', message: 'No se pudo conectar con el servidor' };
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* respuesta sin cuerpo (204) */ }
  if (!res.ok) {
    if (res.status === 401 && token && path !== '/login') { logout(); }
    throw { status: res.status, code: data?.error, message: data?.message || `Error ${res.status}`, errors: data?.errors };
  }
  return data;
}
const errorText = (e) => {
  const detail = e.errors ? ' ' + Object.values(e.errors).flat().join(' ') : '';
  return (e.message || 'Ocurrió un error') + detail;
};

/* ---------- Utilidades de formato ---------- */
const LABELS = {
  id: 'Id', nit: 'NIT', legal_name: 'Razón social', trade_name: 'Nombre comercial', phone: 'Teléfono',
  email: 'Correo', address: 'Dirección', city: 'Ciudad', delivery_days: 'Días de entrega',
  person_type: 'Tipo de persona', name: 'Nombre', code: 'Código', sale_price: 'Precio de venta',
  product_id: 'Producto', product_name: 'Producto', product_code: 'Código', quantity: 'Cantidad',
  total: 'Total', minimum_stock: 'Stock mínimo', warehouse: 'Bodega', warehouse_id: 'Bodega',
  inventory_value: 'Valor del inventario', total_products: 'Total de productos', total_units: 'Total de unidades',
  below_minimum: 'Bajo el mínimo', current_quantity: 'Cantidad actual', units_sold: 'Unidades vendidas',
  category: 'Categoría', category_id: 'Categoría', supplier_id: 'Proveedor', unit_of_measure: 'Unidad',
  is_active: 'Activo', active: 'Activo', description: 'Descripción', first_name: 'Nombre', last_name: 'Apellido',
  document_type: 'Tipo doc.', document_number: 'Documento', role: 'Rol', role_id: 'Rol',
};
const WORDS = {
  total: 'total', products: 'productos', product: 'producto', units: 'unidades', unit: 'unidad',
  inventory: 'inventario', value: 'valor', valuation: 'valorización', below: 'bajo', minimum: 'mínimo',
  current: 'actual', quantity: 'cantidad', stock: 'existencias', sales: 'ventas', sold: 'vendidas',
  rotation: 'rotación', suggested: 'sugerida', suggestion: 'sugerencia', days: 'días', day: 'día',
  demand: 'demanda', daily: 'diaria', alert: 'alerta', alerts: 'alertas', warehouse: 'bodega',
  warehouses: 'bodegas', category: 'categoría', price: 'precio', name: 'nombre', available: 'disponible',
  reorder: 'reposición', point: 'punto', coverage: 'cobertura', season: 'temporada', factor: 'factor',
  from: 'desde', to: 'hasta', period: 'periodo', average: 'promedio', count: 'cantidad', low: 'bajo',
  status: 'estado', supplier: 'proveedor', code: 'código', top: 'principales', items: 'ítems',
  summary: 'resumen', last: 'últimos', movements: 'movimientos', by: 'por', of: 'de', and: 'y',
};
const humanize = (k) => {
  if (LABELS[k]) return LABELS[k];
  const t = String(k).split('_').map((w) => WORDS[w] || w).join(' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const MONEY = /(price|value|valuation|cost|amount)/i;
const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

function fmt(key, v) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number') return MONEY.test(key) ? cop.format(v) : num.format(v);
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && MONEY.test(key)) return cop.format(Number(v));
  if (typeof v === 'object') return v.name || v.legal_name || v.code || '…';
  return String(v);
}
const isScalar = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const listOf = (d) => (Array.isArray(d) ? d : d?.data || d?.items || d?.results || []);

/* ---------- Creación de elementos (sin innerHTML con datos) ---------- */
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach((c) => { if (c !== null && c !== undefined) n.append(c.nodeType ? c : document.createTextNode(c)); });
  return n;
}

let toastTimer;
function toast(msg, bad = false) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}

/* Tabla. prefer: columnas preferidas. actions(row) -> lista de botones para la última columna */
function table(rows, prefer, actions) {
  if (!rows.length) return el('div', { class: 'empty' }, 'No hay datos para mostrar.');
  let cols = prefer ? prefer.filter((c) => c in rows[0]) : [];
  if (!cols.length) cols = Object.keys(rows[0]).filter((k) => !(rows[0][k] && typeof rows[0][k] === 'object' && !rows[0][k].name));
  const isNum = (k) => rows.some((r) => typeof r[k] === 'number');
  const inactive = (r) => r.is_active === false || r.active === false;
  return el('div', { class: 'table-wrap' }, el('table', {},
    el('thead', {}, el('tr', {}, cols.map((c) => el('th', { class: isNum(c) ? 'num' : '' }, humanize(c))), actions ? el('th', {}, '') : null)),
    el('tbody', {}, rows.map((r) => el('tr', { class: inactive(r) ? 'inactive' : '' },
      cols.map((c) => {
        const v = r[c];
        const cell = el('td', { class: typeof v === 'number' ? 'num' : '' }, fmt(c, v));
        if (typeof v === 'boolean') cell.className = v ? 'badge-ok' : 'badge-bad';
        return cell;
      }),
      actions ? el('td', { class: 'actions-cell' }, actions(r)) : null)))));
}
const mini = (label, onclick, danger) => el('button', { type: 'button', class: 'mini' + (danger ? ' danger' : ''), onclick }, label);

/* Dibuja cualquier JSON: valores sueltos como tarjetas, listas como tablas, objetos como secciones */
function renderData(data, title) {
  const box = el('div', { class: 'section' });
  if (title) box.append(el('h3', {}, humanize(title)));
  if (Array.isArray(data)) {
    box.append(data.length && !isScalar(data[0]) ? table(data) : el('p', {}, data.map(String).join(', ') || '—'));
    return box;
  }
  if (!data || typeof data !== 'object') { box.append(el('p', {}, fmt('', data))); return box; }
  const scalars = Object.entries(data).filter(([, v]) => isScalar(v));
  if (scalars.length) {
    box.append(el('div', { class: 'kpis' }, scalars.map(([k, v]) =>
      el('div', { class: 'card kpi' }, el('div', { class: 'label' }, humanize(k)), el('div', { class: 'value' }, fmt(k, v))))));
  }
  Object.entries(data).filter(([, v]) => !isScalar(v)).forEach(([k, v]) => box.append(renderData(v, k)));
  return box;
}

/* ---------- Formulario genérico (crear, editar y confirmar) ----------
   fields: [{ name, label, type: text|email|password|number|select|textarea, required, options:[{value,label}], full }] */
function openForm({ title, text, fields = [], initial = {}, submitLabel = 'Guardar', onSubmit }) {
  const dlg = $('form-dialog'); const form = $('form-dialog-form'); const err = $('form-error');
  $('form-title').textContent = title;
  const t = $('form-text'); t.hidden = !text; t.textContent = text || '';
  err.hidden = true; $('form-submit').textContent = submitLabel;
  const inputs = {};
  $('form-fields').replaceChildren(...fields.map((f) => {
    let input;
    if (f.type === 'select') {
      input = el('select', { name: f.name }, (f.options || []).map((o) => el('option', { value: o.value }, o.label)));
    } else if (f.type === 'textarea') {
      input = el('textarea', { name: f.name, rows: 3 });
    } else {
      input = el('input', { name: f.name, type: f.type || 'text', required: !!f.required,
        min: f.min, step: f.step, autocomplete: f.type === 'password' ? 'new-password' : 'off' });
    }
    if (f.required && f.type === 'select') input.required = true;
    const v = initial[f.name];
    if (v !== undefined && v !== null) input.value = String(v);
    inputs[f.name] = { input, f };
    return el('label', { class: f.full ? 'full' : '' }, f.label, input);
  }));
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const data = {};
    Object.values(inputs).forEach(({ input, f }) => {
      let v = input.value;
      if (v === '') { if (f.keepEmpty) data[f.name] = null; return; }
      if (f.type === 'number' || f.asNumber) v = Number(v);
      data[f.name] = v;
    });
    const btn = $('form-submit'); btn.disabled = true;
    try { await onSubmit(data); dlg.close(); }
    catch (e) { err.textContent = errorText(e); err.hidden = false; }
    finally { btn.disabled = false; }
  };
  $('form-cancel').onclick = () => dlg.close();
  dlg.showModal();
}
const confirmBox = (title, text, onConfirm) =>
  openForm({ title, text, submitLabel: 'Confirmar', onSubmit: onConfirm });

const opts = (rows, value, label, empty) => [
  ...(empty ? [{ value: '', label: empty }] : []),
  ...rows.map((r) => ({ value: r[value], label: typeof label === 'function' ? label(r) : r[label] })),
];
const flatten = (rows) => rows.flatMap((r) => [r, ...flatten(r.children || r.subcategories || [])]);

/* ---------- Vistas ---------- */
const view = $('view');
const loading = () => el('div', { class: 'loading' }, 'Cargando…');
const failure = (e) => el('p', { class: 'error', role: 'alert' }, errorText(e));
const roleName = (u) => String(typeof u?.role === 'string' ? u.role : u?.role?.name || u?.role?.code || '').toUpperCase();
const isAdmin = () => !roleName(user) || roleName(user) === 'ADMINISTRADOR';
const head = (title, sub, ...tools) => el('div', { class: 'head' },
  el('div', {}, el('h2', {}, title), sub ? el('p', { class: 'sub' }, sub) : null),
  tools.length ? el('div', { class: 'tools' }, tools) : null);

async function loadInto(container, path, build) {
  container.replaceChildren(loading());
  try { container.replaceChildren(build(await api(path))); }
  catch (e) { container.replaceChildren(failure(e)); }
}
/* Ejecuta una acción de escritura y avisa del resultado */
async function act(fn, okMsg, refresh) {
  try { await fn(); toast(okMsg); refresh(); } catch (e) { toast(errorText(e), true); throw e; }
}

/* ===== Proveedores ===== */
const supplierFields = () => [
  { name: 'nit', label: 'NIT', required: true },
  { name: 'person_type', label: 'Tipo de persona', type: 'select',
    options: [{ value: 'JURIDICA', label: 'Jurídica' }, { value: 'NATURAL', label: 'Natural' }] },
  { name: 'legal_name', label: 'Razón social', required: true },
  { name: 'trade_name', label: 'Nombre comercial' },
  { name: 'phone', label: 'Teléfono' },
  { name: 'email', label: 'Correo', type: 'email' },
  { name: 'address', label: 'Dirección' },
  { name: 'city', label: 'Ciudad' },
  { name: 'delivery_days', label: 'Días de entrega', type: 'number', min: 0 },
];

function supplierForm(row, refresh) {
  const edit = !!row;
  openForm({
    title: edit ? 'Editar proveedor' : 'Nuevo proveedor', fields: supplierFields(),
    initial: edit ? row : { person_type: 'JURIDICA', delivery_days: 5 },
    onSubmit: async (data) => {
      await api(edit ? `/proveedores/${row.id}` : '/proveedores', { method: edit ? 'PUT' : 'POST', body: data });
      toast(edit ? 'Proveedor actualizado' : 'Proveedor creado'); refresh();
    },
  });
}

/* ===== Productos y categorías ===== */
async function productForm(row, refresh) {
  const edit = !!row;
  let cats, sups;
  try {
    [cats, sups] = await Promise.all([api('/catalogo/categories'), api('/proveedores')]);
  } catch (e) { toast(errorText(e), true); return; }
  const P = F.product;
  const init = edit ? {
    [P.code]: row[P.code], [P.name]: row[P.name], [P.description]: row[P.description],
    [P.category]: row[P.category] ?? row.category?.id, [P.supplier]: row[P.supplier] ?? row.supplier?.id,
    [P.unit]: row[P.unit], [P.price]: row[P.price],
  } : { [P.unit]: 'UNIDAD' };
  openForm({
    title: edit ? 'Editar producto' : 'Nuevo producto', initial: init,
    fields: [
      { name: P.code, label: 'Código', required: true },
      { name: P.name, label: 'Nombre', required: true },
      { name: P.category, label: 'Categoría', type: 'select', required: true, asNumber: true,
        options: opts(flatten(listOf(cats)), 'id', 'name', 'Selecciona…') },
      { name: P.supplier, label: 'Proveedor', type: 'select', required: true, asNumber: true,
        options: opts(listOf(sups), 'id', (s) => s.trade_name || s.legal_name || s.nit, 'Selecciona…') },
      { name: P.unit, label: 'Unidad de medida', type: 'select', options: UNITS.map((u) => ({ value: u, label: u })) },
      { name: P.price, label: 'Precio de venta', type: 'number', required: true, min: 0, step: 'any' },
      { name: P.description, label: 'Descripción', type: 'textarea', full: true },
    ],
    onSubmit: async (data) => {
      await api(edit ? `/catalogo/products/${row.id}` : '/catalogo/products', { method: edit ? 'PUT' : 'POST', body: data });
      toast(edit ? 'Producto actualizado' : 'Producto creado'); refresh();
    },
  });
}

function categoryForm(row, refresh) {
  const edit = !!row;
  openForm({
    title: edit ? 'Editar categoría' : 'Nueva categoría', initial: row || {},
    fields: [
      { name: 'name', label: 'Nombre', required: true },
      { name: 'description', label: 'Descripción' },
    ],
    onSubmit: async (data) => {
      await api(edit ? `/catalogo/categories/${row.id}` : '/catalogo/categories', { method: edit ? 'PUT' : 'POST', body: data });
      toast(edit ? 'Categoría actualizada' : 'Categoría creada'); refresh();
    },
  });
}

/* ===== Usuarios (Gateway) ===== */
async function userForm(row, refresh) {
  const edit = !!row;
  let roles, questions, warehouses = [];
  try {
    [roles, questions] = await Promise.all([api('/roles'), edit ? Promise.resolve([]) : api('/security-questions')]);
  } catch (e) { toast(errorText(e), true); return; }
  try { warehouses = listOf(await api('/inventario/warehouses')); } catch (e) { /* si Inventario no responde, se escribe el id a mano */ }
  const whField = warehouses.length
    ? { name: 'warehouse_id', label: 'Bodega (Operador y Vendedor)', type: 'select', asNumber: true,
        options: opts(warehouses, 'id', (w) => w.name || w.code || `Bodega ${w.id}`, 'Sin bodega (Administrador)') }
    : { name: 'warehouse_id', label: 'Id de bodega (Operador y Vendedor)', type: 'number', min: 1 };
  const base = [
    { name: 'first_name', label: 'Nombre', required: true },
    { name: 'last_name', label: 'Apellido', required: true },
    { name: 'email', label: 'Correo', type: 'email', required: true },
    { name: 'role_id', label: 'Rol', type: 'select', required: true, asNumber: true,
      options: opts(listOf(roles), 'id', 'name', 'Selecciona…') },
    whField,
  ];
  const create = [
    { name: 'document_type', label: 'Tipo de documento', type: 'select',
      options: [{ value: 'CC', label: 'Cédula (CC)' }, { value: 'CE', label: 'Extranjería (CE)' }, { value: 'PA', label: 'Pasaporte (PA)' }] },
    { name: 'document_number', label: 'Número de documento', required: true },
    ...base,
    { name: 'password', label: 'Contraseña (mínimo 8)', type: 'password', required: true },
    { name: 'security_question_id', label: 'Pregunta de seguridad', type: 'select', required: true, asNumber: true,
      options: opts(listOf(questions), 'id', (q) => q.question || q.name, 'Selecciona…') },
    { name: 'security_answer', label: 'Respuesta de seguridad', required: true },
  ];
  openForm({
    title: edit ? 'Editar usuario' : 'Nuevo usuario', fields: edit ? base : create,
    initial: edit ? { first_name: row.first_name, last_name: row.last_name, email: row.email,
      role_id: row.role_id ?? row.role?.id, warehouse_id: row.warehouse_id } : { document_type: 'CC' },
    onSubmit: async (data) => {
      await api(edit ? `/users/${row.id}` : '/register', { method: edit ? 'PUT' : 'POST', body: data });
      toast(edit ? 'Usuario actualizado' : 'Usuario creado'); refresh();
    },
  });
}

const views = {
  async inicio() {
    const body = el('div');
    view.replaceChildren(head(`Hola, ${user?.first_name || 'bienvenido'}`, 'Resumen del inventario'), body);
    if (!isAdmin()) { body.append(el('div', { class: 'empty' }, 'Usa el menú para consultar el catálogo de productos.')); return; }
    loadInto(body, '/reportes/dashboard', (d) => renderData(d));
  },

  async proveedores() {
    const body = el('div');
    const refresh = () => loadInto(body, '/proveedores', (d) => table(listOf(d),
      ['id', 'nit', 'legal_name', 'trade_name', 'city', 'phone', 'email', 'delivery_days', 'is_active'],
      (r) => [
        mini('Editar', () => supplierForm(r, refresh)),
        r.is_active === false ? null : mini('Dar de baja', () => confirmBox('Dar de baja', `¿Dar de baja a ${r.legal_name}? No se borra, solo se desactiva.`,
          () => act(() => api(`/proveedores/${r.id}/deactivate`, { method: 'PATCH' }), 'Proveedor dado de baja', refresh)), true),
      ]));
    view.replaceChildren(head('Proveedores', 'Empresas que nos surten mercancía',
      el('button', { class: 'btn primary', onclick: () => supplierForm(null, refresh) }, 'Nuevo proveedor')), body);
    refresh();
  },

  async catalogo() {
    let current = 'productos';
    const body = el('div'); const tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': 'Catálogo' });
    const admin = isAdmin();
    let rows = []; let q = '';
    const search = el('input', { type: 'search', placeholder: 'Buscar…', 'aria-label': 'Buscar', oninput: (e) => { q = e.target.value; draw(); } });
    const addBtn = el('button', { class: 'btn primary', hidden: !admin });

    const drawTable = () => {
      const t = q.trim().toLowerCase();
      const f = t ? rows.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(t)) : rows;
      if (current === 'productos') {
        body.replaceChildren(table(f, ['id', 'code', 'name', 'category', 'category_id', 'supplier_id', 'unit_of_measure', 'sale_price', 'is_active'],
          admin ? (r) => [
            mini('Editar', () => productForm(r, load)),
            r.is_active === false ? null : mini('Dar de baja', () => confirmBox('Dar de baja', `¿Dar de baja "${r.name}"? No se borra, solo se desactiva.`,
              () => act(() => api(`/catalogo/products/${r.id}/deactivate`, { method: 'PATCH' }), 'Producto dado de baja', load)), true),
          ] : null));
      } else {
        body.replaceChildren(table(f, ['id', 'name', 'description', 'parent_id', 'is_active'],
          admin ? (r) => [
            mini('Editar', () => categoryForm(r, load)),
            mini('Eliminar', () => confirmBox('Eliminar categoría', `¿Eliminar "${r.name}"? Solo es posible si no tiene productos.`,
              () => act(() => api(`/catalogo/categories/${r.id}`, { method: 'DELETE' }), 'Categoría eliminada', load)), true),
          ] : null));
      }
    };
    const draw = () => drawTable();
    const load = async () => {
      tabs.replaceChildren(...[['productos', 'Productos'], ['categorias', 'Categorías']].map(([k, label]) =>
        el('button', { type: 'button', 'aria-pressed': String(k === current), onclick: () => { current = k; q = ''; search.value = ''; load(); } }, label)));
      addBtn.textContent = current === 'productos' ? 'Nuevo producto' : 'Nueva categoría';
      addBtn.onclick = () => (current === 'productos' ? productForm(null, load) : categoryForm(null, load));
      body.replaceChildren(loading());
      try { rows = listOf(await api(current === 'productos' ? '/catalogo/products' : '/catalogo/categories')); if (current === 'categorias') rows = flatten(rows); drawTable(); }
      catch (e) { body.replaceChildren(failure(e)); }
    };
    view.replaceChildren(head('Catálogo', 'Productos y categorías de la ferretería', search, addBtn), tabs, body);
    load();
  },

  async usuarios() {
    const body = el('div');
    const refresh = () => loadInto(body, '/users', (d) => table(listOf(d),
      ['id', 'first_name', 'last_name', 'email', 'document_type', 'document_number', 'role', 'warehouse_id', 'is_active'],
      (r) => [
        mini('Editar', () => userForm(r, refresh)),
        r.is_active === false
          ? mini('Activar', () => act(() => api(`/users/${r.id}/activate`, { method: 'PATCH' }), 'Usuario activado', refresh))
          : (r.id === user?.id ? null : mini('Desactivar', () => confirmBox('Desactivar usuario', `¿Desactivar a ${r.first_name} ${r.last_name}? Ya no podrá iniciar sesión.`,
              () => act(() => api(`/users/${r.id}/deactivate`, { method: 'PATCH' }), 'Usuario desactivado', refresh)), true)),
      ]));
    view.replaceChildren(head('Usuarios', 'Personas que usan el sistema',
      el('button', { class: 'btn primary', onclick: () => userForm(null, refresh) }, 'Nuevo usuario')), body);
    refresh();
  },

  async reportes() {
    const REPORTS = {
      dashboard: ['Dashboard', '/reportes/dashboard'],
      stock: ['Existencias', '/reportes/stock'],
      valuation: ['Valorización', '/reportes/valuation'],
      rotation: ['Rotación', '/reportes/rotation'],
      suggestions: ['Sugerencias de compra', '/reportes/suggestions'],
    };
    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const dates = { from: iso(new Date(today - 30 * 864e5)), to: iso(today) };
    let current = 'dashboard';
    const body = el('div'); const tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': 'Reporte' });
    const range = el('div', { class: 'tools', hidden: true },
      el('label', {}, 'Desde', el('input', { type: 'date', value: dates.from, onchange: (e) => { dates.from = e.target.value; show(); } })),
      el('label', {}, 'Hasta', el('input', { type: 'date', value: dates.to, onchange: (e) => { dates.to = e.target.value; show(); } })));
    const show = () => {
      tabs.replaceChildren(...Object.entries(REPORTS).map(([k, [label]]) =>
        el('button', { type: 'button', 'aria-pressed': String(k === current), onclick: () => { current = k; show(); } }, label)));
      range.hidden = current !== 'rotation';
      let path = REPORTS[current][1];
      if (current === 'rotation') path += `?from=${dates.from}&to=${dates.to}`;
      loadInto(body, path, (d) => (Array.isArray(d) || Array.isArray(d?.items) ? renderData(listOf(d)) : renderData(d)));
    };
    view.replaceChildren(head('Reportes', 'Solo para administradores'), range, tabs, body);
    show();
  },
};

const SECTIONS = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'proveedores', label: 'Proveedores', admin: true },
  { id: 'catalogo', label: 'Catálogo' },
  { id: 'usuarios', label: 'Usuarios', admin: true },
  { id: 'reportes', label: 'Reportes', admin: true },
];

function go(id) {
  $('nav').replaceChildren(...SECTIONS.filter((s) => !s.admin || isAdmin()).map((s) =>
    el('button', { type: 'button', 'aria-current': s.id === id ? 'page' : false, onclick: () => go(s.id) }, s.label)));
  views[id]();
}

/* ---------- Login / logout ---------- */
function showApp() {
  $('login-screen').hidden = true; $('app').hidden = false;
  $('user-name').textContent = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email || '';
  $('user-role').textContent = roleName(user) || 'USUARIO';
  go('inicio');
}
function showLogin(msg) {
  $('app').hidden = true; $('login-screen').hidden = false;
  const e = $('login-error'); e.hidden = !msg; e.textContent = msg || '';
}
async function logout() {
  const had = session.get('token');
  session.clear(); user = null; showLogin();
  if (had) { try { await fetch(API + '/logout', { method: 'POST', headers: { Authorization: `Bearer ${had}`, Accept: 'application/json' } }); } catch (e) {} }
}

$('login-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const btn = ev.submitter || ev.target.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const r = await api('/login', { method: 'POST', body: { email: $('email').value.trim(), password: $('password').value } });
    session.set('token', r.token); session.set('user', JSON.stringify(r.user)); user = r.user;
    $('password').value = ''; showApp();
  } catch (e) { showLogin(errorText(e)); }
  finally { btn.disabled = false; }
});
$('logout').addEventListener('click', logout);

/* Arranque: si hay sesión guardada, entra directo */
(function init() {
  try { user = JSON.parse(session.get('user')); } catch (e) { user = null; }
  if (session.get('token') && user) showApp(); else showLogin();
})();
