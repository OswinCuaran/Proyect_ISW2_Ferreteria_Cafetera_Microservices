# Documentación de la API

Esta es la referencia de todas las rutas del sistema tal como las usa un cliente, por ejemplo la aplicación web en React. Todas entran por el API Gateway, en `http://localhost:8000/api` con Docker Compose o en `http://IP_DE_MINIKUBE:30080/api` con Kubernetes. El Gateway revisa el token y el rol del usuario y reenvía la petición al microservicio que corresponde.

El README de cada microservicio explica sus reglas de negocio con más detalle. Los contratos de la segunda entrega, en `docs/Entrega_2/contratos_api`, fueron el diseño inicial; esta referencia es la que corresponde a lo implementado.

## Autenticación

Primero se inicia sesión con `POST /api/login`. La respuesta trae un token que se envía en todas las demás peticiones:

```
Authorization: Bearer TOKEN
Accept: application/json
```

Hay tres roles. El Administrador puede hacer todo y trabaja con las tres bodegas. El Operador y el Vendedor solo trabajan con la bodega que tienen asignada.

## Formato de las respuestas

Los campos de los JSON van en inglés y en `snake_case`. Cuando algo se crea o se modifica, la respuesta trae un `message` y el recurso:

```json
{
  "message": "Proveedor registrado correctamente",
  "supplier": { "id": 1, "nit": "900123456-1", "legal_name": "Cementos del Café S.A.S" }
}
```

Los errores siempre tienen la misma forma, con un código en mayúsculas, un mensaje en español y el identificador de la petición para buscarla en los logs:

```json
{
  "error": "EXISTENCIAS_INSUFICIENTES",
  "message": "Solo hay 6.000 unidades del producto 1 en la Bodega central Manizales",
  "correlation_id": "3f2a9c1e-7b4d-4e8a-9f61-2c5d8e0a1b47"
}
```

| Código HTTP | Error | Cuándo pasa |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo o tiene un valor que no sirve. Trae el detalle en `errors` |
| 401 | `NO_AUTENTICADO` | La petición no trae token o el token no es válido |
| 403 | `SIN_PERMISO` | El rol del usuario no puede usar esa ruta |
| 403 | `BODEGA_NO_PERMITIDA` | Un Operador o Vendedor intenta trabajar con otra bodega |
| 404 | `NO_ENCONTRADO` | La ruta o el recurso no existen |
| 409 | `DUPLICADO`, `EXISTENCIAS_INSUFICIENTES` y otros | La operación choca con una regla de negocio |
| 429 | `DEMASIADOS_INTENTOS` | Más de 10 intentos por minuto en las rutas públicas |
| 503 | `SERVICIO_NO_DISPONIBLE` | El microservicio no respondió en 2 segundos |

## Gateway: sesión y usuarios

| Método | Ruta | Quién puede | Qué hace |
|---|---|---|---|
| POST | `/api/login` | Público | Inicia sesión y devuelve el token |
| GET | `/api/password/question?email=` | Público | Muestra la pregunta de seguridad del usuario |
| POST | `/api/password/recover` | Público | Cambia la contraseña con la respuesta de seguridad |
| POST | `/api/logout` | Cualquier usuario | Cierra la sesión |
| GET | `/api/me` | Cualquier usuario | Datos del usuario que inició sesión |
| PUT | `/api/password` | Cualquier usuario | Cambia la contraseña |
| POST | `/api/register` | Administrador | Registra un usuario |
| GET | `/api/users?role=&warehouse_id=&is_active=` | Administrador | Lista los usuarios |
| PUT | `/api/users/{id}` | Administrador | Actualiza un usuario |
| PATCH | `/api/users/{id}/deactivate` | Administrador | Desactiva un usuario |
| PATCH | `/api/users/{id}/activate` | Administrador | Vuelve a activar un usuario |
| GET | `/api/roles` | Administrador | Lista los roles con sus permisos |
| GET | `/api/security-questions` | Administrador | Lista las preguntas de seguridad |

Iniciar sesión:

```
POST /api/login
{ "email": "admin@ferreteria.co", "password": "********" }
```

Registrar un usuario. El Operador y el Vendedor necesitan `warehouse_id`:

```
POST /api/register
{
  "document_type": "CC",
  "document_number": "1053000111",
  "first_name": "Carlos",
  "last_name": "Gómez",
  "email": "carlos@ferreteria.co",
  "password": "Clave12345",
  "role_id": 2,
  "warehouse_id": 1,
  "security_question_id": 1,
  "security_answer": "manizales"
}
```

Cambiar la contraseña y recuperarla:

```
PUT /api/password
{ "current_password": "Clave12345", "new_password": "NuevaClave123" }

POST /api/password/recover
{ "email": "carlos@ferreteria.co", "security_answer": "manizales", "new_password": "NuevaClave123" }
```

## Inventario

| Método | Ruta | Quién puede | Qué hace |
|---|---|---|---|
| GET | `/api/inventario/warehouses?is_active=` | Todos | Lista las bodegas |
| POST | `/api/inventario/warehouses` | Administrador | Crea una bodega |
| PUT | `/api/inventario/warehouses/{id}` | Administrador | Actualiza una bodega |
| PATCH | `/api/inventario/warehouses/{id}/deactivate` | Administrador | Desactiva una bodega sin existencias |
| PATCH | `/api/inventario/warehouses/{id}/activate` | Administrador | Vuelve a activar una bodega |
| POST | `/api/inventario/movements/entries` | Administrador y Operador | Registra una entrada |
| POST | `/api/inventario/movements/exits` | Todos | Registra una venta o una salida |
| POST | `/api/inventario/movements/adjustments` | Administrador y Operador | Registra un ajuste con su motivo |
| GET | `/api/inventario/movements?product_id=&warehouse_id=&from=&to=` | Administrador y Operador | Kardex de un producto |
| POST | `/api/inventario/transfers` | Administrador y Operador | Traslada productos entre bodegas |
| GET | `/api/inventario/stock/{product_id}` | Todos | Disponibilidad de un producto en cada bodega |
| GET | `/api/inventario/stock/below-minimum?warehouse_id=` | Administrador y Operador | Productos por debajo del stock mínimo |
| PUT | `/api/inventario/stock/{warehouse_id}/{product_id}/minimum` | Administrador | Configura el stock mínimo |

Los tipos de movimiento son `ENTRADA_COMPRA` y `DEVOLUCION_CLIENTE` para entradas, `SALIDA_VENTA_MOSTRADOR`, `SALIDA_VENTA_MAYORISTA` y `DEVOLUCION_PROVEEDOR` para salidas, y `AJUSTE_POSITIVO` y `AJUSTE_NEGATIVO` para ajustes.

```
POST /api/inventario/movements/exits
{ "type": "SALIDA_VENTA_MOSTRADOR", "product_id": 1, "warehouse_id": 1, "quantity": 3 }

POST /api/inventario/movements/entries
{ "type": "ENTRADA_COMPRA", "product_id": 1, "warehouse_id": 1, "quantity": 50, "reference": "FAC-1020" }

POST /api/inventario/movements/adjustments
{ "type": "AJUSTE_NEGATIVO", "product_id": 1, "warehouse_id": 1, "quantity": 2, "reason": "Bultos dañados por humedad" }

POST /api/inventario/transfers
{ "origin_warehouse_id": 1, "destination_warehouse_id": 2, "items": [{ "product_id": 1, "quantity": 10 }], "notes": "Reposición Pereira" }

PUT /api/inventario/stock/1/1/minimum
{ "minimum_stock": 10 }

POST /api/inventario/warehouses
{ "code": "MZL2", "name": "Bodega norte Manizales", "city": "Manizales", "address": "Calle 70 # 20-15", "phone": "6068800000", "is_main": false }
```

## Proveedores

Todas las rutas son solo para el Administrador.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/proveedores?search=&is_active=` | Lista los proveedores y busca por NIT o razón social |
| POST | `/api/proveedores` | Registra un proveedor |
| GET | `/api/proveedores/{id}` | Consulta un proveedor |
| PUT | `/api/proveedores/{id}` | Actualiza un proveedor |
| PATCH | `/api/proveedores/{id}/deactivate` | Da de baja un proveedor |
| GET | `/api/proveedores/{id}/contacts` | Lista los contactos de un proveedor |
| POST | `/api/proveedores/{id}/contacts` | Agrega un contacto |

```
POST /api/proveedores
{
  "nit": "900123456-1",
  "person_type": "JURIDICA",
  "legal_name": "Cementos del Café S.A.S",
  "trade_name": "Cementos del Café",
  "phone": "3001234567",
  "email": "ventas@cementos.co",
  "address": "Carrera 23 # 45-10",
  "city": "Manizales",
  "delivery_days": 3
}

POST /api/proveedores/1/contacts
{ "name": "Laura Ríos", "position": "Asesora comercial", "phone": "3109876543", "email": "laura@cementos.co", "is_primary": true }
```

## Catálogo

| Método | Ruta | Quién puede | Qué hace |
|---|---|---|---|
| GET | `/api/catalogo/products?search=&category_id=&supplier_id=&is_active=` | Todos | Busca y filtra productos |
| GET | `/api/catalogo/products/{id}` | Todos | Consulta un producto |
| POST | `/api/catalogo/products` | Administrador | Registra un producto |
| PUT | `/api/catalogo/products/{id}` | Administrador | Actualiza un producto |
| PATCH | `/api/catalogo/products/{id}/deactivate` | Administrador | Da de baja un producto |
| GET | `/api/catalogo/categories?parent_category_id=` | Todos | Lista las categorías o las subcategorías de una categoría |
| POST | `/api/catalogo/categories` | Administrador | Crea una categoría |
| PUT | `/api/catalogo/categories/{id}` | Administrador | Actualiza una categoría |
| DELETE | `/api/catalogo/categories/{id}` | Administrador | Elimina una categoría sin productos ni subcategorías |

La unidad de medida puede ser `UNIDAD`, `PAR`, `CAJA`, `METRO`, `ROLLO`, `KILOGRAMO`, `BULTO`, `LITRO` o `GALON`.

```
POST /api/catalogo/categories
{ "name": "Cementos", "description": "Cementos y morteros" }

POST /api/catalogo/products
{
  "code": "CEM-50",
  "name": "Cemento gris 50 kg",
  "description": "Cemento de uso general",
  "category_id": 1,
  "supplier_id": 1,
  "unit_of_measure": "BULTO",
  "sale_price": 32000
}
```

## Compras y devoluciones

| Método | Ruta | Quién puede | Qué hace |
|---|---|---|---|
| GET | `/api/compras/orders?status=&supplier_id=` | Administrador | Lista las órdenes de compra |
| POST | `/api/compras/orders` | Administrador | Crea una orden en BORRADOR |
| GET | `/api/compras/orders/{id}` | Administrador y Operador | Orden con lo pedido, lo recibido y lo pendiente |
| PATCH | `/api/compras/orders/{id}/status` | Administrador | Envía o cancela una orden |
| POST | `/api/compras/orders/{id}/receptions` | Administrador y Operador | Registra la llegada de mercancía |
| GET | `/api/compras/returns?type=&warehouse_id=` | Administrador | Lista las devoluciones |
| POST | `/api/compras/returns` | Administrador y Operador | Registra una devolución de cliente o a proveedor |

```
POST /api/compras/orders
{
  "supplier_id": 1,
  "destination_warehouse_id": 1,
  "expected_date": "2026-12-20",
  "notes": "Pedido de fin de año",
  "items": [{ "product_id": 1, "quantity_ordered": 100, "unit_price": 25000 }]
}

PATCH /api/compras/orders/1/status
{ "status": "ENVIADA" }

POST /api/compras/orders/1/receptions
{ "items": [{ "product_id": 1, "quantity_received": 60 }], "notes": "Llegó la primera parte" }

POST /api/compras/returns
{
  "type": "CLIENTE",
  "warehouse_id": 1,
  "sale_reference": "VEN-3001",
  "reason": "El cliente compró de más",
  "items": [{ "product_id": 1, "quantity": 2, "product_condition": "BUEN_ESTADO" }]
}
```

En una devolución a proveedor el `type` es `PROVEEDOR` y se envía también el `order_id` de la orden de compra.

## Reportes

Todas las rutas son solo para el Administrador.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/reportes/stock?warehouse_id=&category_id=` | Existencias por producto y bodega |
| GET | `/api/reportes/valuation?warehouse_id=` | Valor del inventario por bodega y por producto |
| GET | `/api/reportes/rotation?from=&to=&warehouse_id=&limit=` | Productos de mayor y menor rotación en un periodo |
| GET | `/api/reportes/suggestions?warehouse_id=` | Sugerencias de reabastecimiento |
| GET | `/api/reportes/dashboard` | Indicadores generales del inventario |

En `/rotation` las fechas `from` y `to` son obligatorias y van en formato `AAAA-MM-DD`.

## Rutas internas

Estas rutas no las usa el cliente. Las llaman los servicios entre sí con el header `X-Internal-Token`.

| Método | Ruta | Quién la llama | Qué hace |
|---|---|---|---|
| GET | `/api/internal/users?role=&warehouse_id=` en el Gateway | Notificaciones | Usuarios a los que se les avisa una alerta |
| POST | `/alerts` en Notificaciones | Inventario | Recibe una alerta de stock bajo |
| GET | `/health` en cada microservicio | Docker y Kubernetes | Revisa que el servicio esté vivo |
