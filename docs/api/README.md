# Documentación de API (OpenAPI 3.0)

Contratos de los microservicios, **actualizados al código final** (rutas y campos en inglés, igual que la guía de integración con el Gateway).

| Archivo | Servicio | Cómo se consume |
|---|---|---|
| `proveedores.yaml` | Proveedores (Django) | Por el Gateway: `/api/proveedores/...` |
| `catalogo.yaml` | Catálogo (Express) | Por el Gateway: `/api/catalogo/...` |
| `reportes.yaml` | Reportes (Flask) | Por el Gateway: `/api/reportes/...` |
| `notificaciones.yaml` | Notificaciones (Express) | Solo interno, con `X-Internal-Token` |

Estos contratos reemplazan a los de `docs/Entrega_2/contratos_api/`, que usaban nombres en español de la fase de diseño.

## Cómo verlos como Swagger

**Opción 1 (sin instalar nada):** abrir https://editor.swagger.io, menú *File > Import file* y elegir el `.yaml`.

**Opción 2 (Swagger UI local con Docker):** desde la carpeta que contiene `api-docs/`:

```bash
docker run --rm -p 8082:8080 \
  -e URLS='[{"url":"/docs/proveedores.yaml","name":"Proveedores"},{"url":"/docs/catalogo.yaml","name":"Catalogo"},{"url":"/docs/reportes.yaml","name":"Reportes"},{"url":"/docs/notificaciones.yaml","name":"Notificaciones"}]' \
  -v "$(pwd)/api-docs:/usr/share/nginx/html/docs:ro" \
  swaggerapi/swagger-ui
```

Abrir http://localhost:8082 y elegir el servicio en el selector superior. Para probar las rutas con *Try it out*, primero hacer `POST /api/login`, copiar el token y pegarlo en el botón *Authorize*.
