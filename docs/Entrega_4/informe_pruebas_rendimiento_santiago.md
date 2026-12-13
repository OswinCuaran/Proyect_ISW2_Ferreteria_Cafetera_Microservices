# Informe de pruebas de rendimiento – Santiago López Flor

**Proyecto:** Sistema de Gestión de Inventarios – Ferretería Cafetera (Ingeniería de Software II)
**Servicios evaluados:** Proveedores (Django), Catálogo (Express), Notificaciones (Express) y Reportes (Flask)
**Herramienta:** Locust 2.47 (modo headless). Script: `locust/locustfileSantiago.py`. Ejecución: `locust/run_all.sh`. Resultados en CSV: `locust/results/`.

## 1. Metodología

Se definieron 15 pruebas sobre 4 servicios, con tres escenarios de carga. Todas las pruebas pasan por el API Gateway (`http://localhost:8000`), excepto C05, N01 y N02, que llaman directamente al servicio para aislar su costo propio.

| Escenario | Forma de la carga |
|---|---|
| Carga normal | 50 usuarios constantes, 45 s |
| Estrés | 25 a 150 usuarios (+25 cada 15 s), 90 s |
| Pico (spike) | 10 a 100 y de vuelta a 10 usuarios, 50 s |

- Cada usuario virtual espera entre 0,5 y 1,5 s entre peticiones, por lo que en carga normal el rendimiento queda cerca de 47 peticiones por segundo (50 usuarios): ese valor lo limita el tiempo de espera de los usuarios y no la capacidad del servidor.
- El login se hace una sola vez al inicio (el Gateway limita el login a 10 por minuto) y el token se comparte entre los usuarios virtuales.
- **Métricas:** número de peticiones, throughput (peticiones/s), tiempo de respuesta medio, mediana (p50), percentiles 95 y 99, máximo y tasa de error.
- **Criterios de aceptación:** en carga normal, 0 % de errores y p95 inferior a 2 s (el script marca la prueba como fallida si no se cumple). Para todas, RNF06: consultas con respuesta inferior a 2 s.
- **Entorno:** Docker Compose en un MacBook Air (Apple Silicon), con los servicios, el Gateway y las bases de datos en la misma máquina que el generador de carga.

## 2. Resultados

Tiempos en milisegundos.

| ID | Servicio | Endpoint | Escenario | Peticiones | Req/s | Medio | p50 | p95 | p99 | Máx. | Errores |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P01 | Proveedores | `GET /api/proveedores` | Carga normal | 2092 | 46,4 | 41 | 11 | 21 | 1400 | 2450 | 0,00 % |
| P02 | Proveedores | `POST /api/proveedores` | Carga normal | 2147 | 47,6 | 14 | 12 | 25 | 45 | 66 | 0,00 % |
| P03 | Proveedores | `GET /api/proveedores` | Estrés | 6166 | 68,4 | 279 | 98 | 910 | 2300 | 4949 | 0,00 % |
| P04 | Proveedores | `GET /api/proveedores` | Pico | 2173 | 43,4 | 89 | 64 | 150 | 750 | 949 | 0,00 % |
| C01 | Catálogo | `GET /api/catalogo/products` | Carga normal | 2143 | 47,5 | 12 | 10 | 19 | 64 | 105 | 0,00 % |
| C02 | Catálogo | `GET /api/catalogo/products/1` | Carga normal | 2127 | 47,1 | 11 | 9 | 19 | 36 | 128 | 0,00 % |
| C03 | Catálogo | `GET /api/catalogo/products` | Estrés | 7695 | 85,3 | 34 | 10 | 18 | 130 | 4176 | 0,00 % |
| C04 | Catálogo | `GET /api/catalogo/products` | Pico | 2310 | 46,1 | 19 | 10 | 40 | 250 | 263 | 0,00 % |
| C05 | Catálogo | `GET /products (directo, sin Gateway)` | Carga normal | 2143 | 47,5 | 3 | 3 | 5 | 11 | 35 | 0,00 % |
| R01 | Reportes | `GET /api/reportes/dashboard` | Carga normal | 2074 | 46,0 | 25 | 18 | 47 | 220 | 477 | 0,00 % |
| R02 | Reportes | `GET /api/reportes/stock` | Carga normal | 2134 | 47,3 | 17 | 15 | 29 | 59 | 102 | 0,14 % |
| R03 | Reportes | `GET /api/reportes/dashboard` | Estrés | 7579 | 84,0 | 42 | 25 | 120 | 390 | 640 | 0,08 % |
| R04 | Reportes | `GET /api/reportes/stock` | Pico | 2289 | 45,7 | 28 | 17 | 36 | 360 | 399 | 0,04 % |
| N01 | Notificaciones | `POST /alerts (directo, sin Gateway)` | Carga normal | 2170 | 48,1 | 2 | 1 | 3 | 10 | 28 | 0,00 % |
| N02 | Notificaciones | `POST /alerts (directo, sin Gateway)` | Pico | 2321 | 46,5 | 4 | 1 | 5 | 98 | 119 | 0,00 % |

Las pruebas de Reportes (R01 a R04) se ejecutaron por primera vez el 23 de noviembre con 100 % de errores 503, porque los servicios de los que depende Reportes no estaban disponibles. Esos resultados se descartaron y las pruebas se repitieron el 12 de diciembre con el sistema completo en ejecución. La tabla muestra los resultados de esa repetición.

## 3. Análisis

**Cumplimiento de RNF06.** Los percentiles 95 de las 15 pruebas están por debajo de 2 s, incluso en estrés con 150 usuarios. El peor caso es P03 (Proveedores en estrés), con p95 de 910 ms.

**Catálogo.** Es el servicio más estable: en estrés con 150 usuarios (C03) mantiene la mediana en 10 ms y el p95 en 18 ms, sin errores. El máximo de 4,2 s en C03 es un caso aislado: el p99 es de 130 ms.

**Proveedores.** Es el que más se degrada bajo presión. En P03, con 150 usuarios, el tiempo medio sube a 278 ms, el p99 a 2,3 s y el máximo a 4,9 s. Su Dockerfile ejecuta Gunicorn con 3 procesos sincrónicos (`--workers 3`) y sin hilos, así que, con más usuarios simultáneos que procesos, las peticiones esperan en cola. Esta es la explicación más probable, pero no se verificó con una prueba que variara el número de procesos. En escritura (P02, POST) responde en 14 ms de media y 25 ms de p95, sin errores. En P01, el p99 de 1,4 s y el máximo de 2,4 s se concentran en las primeras peticiones, antes de que el servicio se estabilice.

**Reportes.** Con el sistema completo en ejecución, el dashboard responde con p95 de 47 ms en carga normal (R01) y de 120 ms en estrés con 150 usuarios (R03); el reporte de existencias, con 29 ms (R02) y 36 ms en pico (R04). Hubo 10 errores en total (0,04 % a 0,14 %), todos `RemoteDisconnected` (el servidor cerró la conexión sin responder). Una causa probable es el cierre de conexiones persistentes (keep-alive) en alguno de los servidores intermedios bajo ráfagas, pero no se confirmó. Como en R02 (carga normal) hubo 3 errores, esa prueba **no cumple estrictamente** el criterio de 0 % de errores que se fijó para carga normal.

**Notificaciones.** Responde de inmediato (202) porque el envío del correo se hace en segundo plano: 1,7 ms de media en carga normal y 4,4 ms en pico, con p99 de 98 ms en el pico.

**Costo del API Gateway.** C01 y C05 consultan el mismo listado de productos, la primera por el Gateway y la segunda directamente a Catálogo:

| Ruta | Medio | p95 | p99 |
|---|---|---|---|
| Directo a Catálogo (C05) | 3,3 ms | 5 ms | 11 ms |
| Por el Gateway (C01) | 11,8 ms | 19 ms | 64 ms |

El Gateway añade cerca de 8 ms de media por petición. A cambio centraliza la autenticación, la autorización por rol y el enrutamiento, y es el único punto de entrada exigido por el enunciado (RNF09). El costo es pequeño frente al límite de 2 s.

## 4. Comparación antes y después

- **Con y sin Gateway:** se midió el costo del Gateway (sección anterior).
- **Reportes, antes y después de restablecer sus dependencias:** la primera ejecución falló en el 100 % de las peticiones (503) y la segunda tuvo entre 0,04 % y 0,14 % de errores. Es una corrección de entorno, no una optimización del código.
- No se midió una optimización de código propia en un mismo escenario antes y después.

## 5. Conclusiones y mejoras propuestas

1. Los servicios cumplen el límite de 2 s en todos los escenarios probados, en una sola máquina.
2. Proveedores es el cuello de botella: aumentar los procesos de Gunicorn o agregar hilos (`--threads`) y repetir P03 permitiría medir el antes y después.
3. Investigar los `RemoteDisconnected` ajustando el tiempo de keep-alive del Gateway y repitiendo R02.
4. Escalar horizontalmente Proveedores en Kubernetes y comparar el rendimiento con 1 y con 3 réplicas.
5. Repetir las pruebas dentro del clúster de Kubernetes, ya que los resultados actuales corresponden a Docker Compose.