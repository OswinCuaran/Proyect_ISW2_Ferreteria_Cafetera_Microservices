# Frontend

Es la aplicación web con la que trabajan los usuarios de la ferretería. Está hecha en React y no se conecta directamente con ningún microservicio: todas sus peticiones van al API Gateway, que revisa el token y el rol de cada usuario.

## Tecnología

| | |
|---|---|
| Lenguaje | JavaScript |
| Framework | React con Vite |
| Servidor | nginx |
| Puerto del contenedor | 80 |
| Nombre del contenedor | `frontend` (en tu equipo `http://localhost:8081`, en Kubernetes el puerto 30081) |

## Funcionalidades

- Inicio de sesión con el correo y la contraseña del Gateway.
- Menú que cambia según el rol: el Vendedor ve Inicio, Existencias y Productos, el Operador además ve las alertas, y el Administrador ve todo.
- Dashboard con el valor del inventario, los productos agotados, los que están bajo el mínimo y la rotación promedio.
- Consulta de la disponibilidad de un producto en las tres sedes y registro de ventas y entradas.
- Lista y búsqueda de productos, registro de productos nuevos y baja de productos.
- Alertas de los productos que quedaron por debajo del stock mínimo.
- Órdenes de compra: crearlas, enviarlas al proveedor y recibir la mercancía, que entra sola al inventario.
- Registro y baja de proveedores.
- Reportes de valor del inventario, rotación y sugerencias de reabastecimiento.
- Lista de usuarios con la opción de activarlos o desactivarlos.

## Se comunica con

- **API Gateway:** nginx sirve la página y reenvía todo lo que empieza por `/api` a `http://gateway:8000`. Como el navegador ve un solo origen, no hace falta configurar CORS.

## Pantallas

| Pantalla | Quién la ve | Rutas que usa |
|---|---|---|
| Inicio | Todos | `/api/reportes/dashboard`, `/api/inventario/warehouses` |
| Existencias | Todos | `/api/inventario/stock/{id}`, `/api/inventario/movements/exits`, `/api/inventario/movements/entries` |
| Productos | Todos | `/api/catalogo/products`, `/api/catalogo/categories` |
| Alertas | Administrador y Operador | `/api/inventario/stock/below-minimum` |
| Compras | Administrador | `/api/compras/orders` y sus recepciones |
| Proveedores | Administrador | `/api/proveedores` |
| Reportes | Administrador | `/api/reportes/valuation`, `/api/reportes/rotation`, `/api/reportes/suggestions` |
| Usuarios | Administrador | `/api/users` |

## Reglas de negocio

- El token que devuelve el Gateway se guarda en el navegador y se envía en cada petición. Si el Gateway responde que la sesión ya no es válida, la aplicación vuelve al inicio de sesión.
- El menú solo muestra lo que el rol puede usar, pero quien decide de verdad es el Gateway: si alguien intenta una ruta sin permiso, recibe `403 SIN_PERMISO`.
- El Operador y el Vendedor solo registran movimientos en su propia bodega, por eso en Existencias la bodega les aparece fija.
- Los mensajes de éxito y de error son los mismos que devuelven los microservicios.

## Cómo levantarlo

Con Docker Compose, junto con el resto del sistema:

```bash
docker compose up -d --build frontend
```

La aplicación queda en `http://localhost:8081`.

Para trabajar en el código sin contenedor, con el Gateway corriendo en el puerto 8000:

```bash
cd frontend
npm install
npm run dev
```

Vite abre la aplicación en `http://localhost:5173` y le pasa las peticiones de `/api` al Gateway.

En Kubernetes se despliega con `k8s/27-frontend.yaml` y queda en el puerto 30081 de Minikube. Los pasos están en el [README de k8s](../k8s/README.md).

## Requisitos que cubre

Es la interfaz para los requisitos funcionales del sistema, desde el inicio de sesión hasta los reportes.

## Documentación

- Rutas de la API que usa: [`docs/API.md`](../docs/API.md)
