# Observabilidad y monitoreo

Qué publica la app para saber si funciona, cómo leerlo y qué conectar al desplegar. Decisión y alternativas en la
[ADR 0071](../02-architecture/adr/0071-observabilidad-sin-proveedor.md); auditoría del 2026-12-06.

## Resumen

| Necesidad | Qué hay en la app | Qué falta al desplegar |
|---|---|---|
| Registro estructurado | `log` (`src/lib/log.ts`): JSON por línea en producción, `requestId` en la API | Un colector de logs y su retención |
| Tracing | `x-request-id` de punta a punta en la API (acepta el del proxy) | OpenTelemetry, cuando haya un backend de trazas |
| Métricas | `GET /api/metrics` (Prometheus) con `METRICS_TOKEN` | Quien las lea: Prometheus, Grafana Alloy, Grafana Cloud |
| Seguimiento de errores | `onRequestError` + `withErrorHandling` → `log.error` con `digest`/`requestId`; `app_server_errors_total` | Un servicio de errores (Sentry/GlitchTip) si los logs no alcanzan |
| APM | Latencia por ruta (`http_server_request_duration_seconds`), colas, event loop | Trazas por petición (OpenTelemetry) |
| Uptime | `/api/health` (vivo) y `/api/health/ready` (llega a la base) | Un monitor externo que los consulte |
| Base de datos | Límites por conexión, `pnpm run db:slow-queries`, guía de `pg_stat_statements` | `postgres_exporter` y `log_min_duration_statement` en el servidor |
| Alertas | Reglas escritas: [`observability-alerts.yml`](./observability-alerts.yml) | Cargarlas y elegir el canal de aviso |

## Registro

Toda línea de `src/` pasa por `log.debug/info/warn/error(mensaje, campos)`. ESLint prohíbe `console` (salvo tests, el
script de migraciones y la bandeja de correo de desarrollo).

```json
{"time":"2026-12-06T10:15:02.114Z","level":"error","msg":"error no controlado en route handler","requestId":"6f1c…","method":"POST","route":"/api/lists/[id]/items","error":{"type":"Error","message":"canceling statement due to statement timeout","code":"57014","stack":"at …"}}
```

- **Contexto:** dentro de una petición a la API, cada línea lleva `requestId`, `method` y `route` (la plantilla, no la URL).
- **Acceso:** una línea `info` `petición` por petición a la API (`status`, `durationMs`); `warn` `petición lenta` si supera
  `LOG_SLOW_REQUEST_MS` (1000 ms). `/api/health*` y `/api/metrics` no dejan línea de acceso.
- **Errores:** un `Error` en los campos sale como `{ type, message, code, digest, stack, cause }`. El mensaje de un fallo de
  consulta es el de Postgres, nunca el de drizzle (que trae los parámetros).
- **Ocultación:** claves cuyo nombre contiene `password`, `token`, `secret`, `authorization`, `cookie`, `apiKey` o `email` →
  `[redactado]`, también anidadas. No pongas datos personales en el **mensaje**: ahí no se ocultan.
- **Variables:** `LOG_LEVEL` (`debug`, `info`, `warn`, `error`; por defecto `info`, y `warn` en los tests), `LOG_FORMAT`
  (`json` o `pretty`; por defecto `json` en producción).
- Next imprime además su propia salida (arranque, errores de render en texto). Las líneas JSON son las que se filtran.

### Encontrar un fallo que alguien reportó

- **Pantalla de error de una página:** el código de referencia es el `digest`. Buscar `"digest":"<código>"` (línea de
  `onRequestError`, mensaje `error del servidor`) cerca de la hora del aviso.
- **Error 500 de la API:** el cuerpo trae `requestId` y la cabecera `x-request-id`. Buscar `"requestId":"<id>"`: aparecen la
  línea del error y la de acceso de esa petición.

## Métricas

`GET /api/metrics` con `Authorization: Bearer <METRICS_TOKEN>` (mínimo 32 caracteres; `openssl rand -hex 32`). Sin la
variable la ruta responde 404; con un token incorrecto, 401. Las métricas son **de la instancia**: con varias, el recolector
lee cada una.

| Métrica | Tipo | Etiquetas | Para qué |
|---|---|---|---|
| `http_server_requests_total` | counter | `method`, `route`, `status` | Tráfico y tasa de errores 5xx de la API |
| `http_server_request_duration_seconds` | histogram | `method`, `route` | p50/p95/p99 por ruta (incluido el frío del catálogo) |
| `app_server_errors_total` | counter | `route_type` | Errores de render, server components y server actions |
| `app_aborted_stream_renders_total` | counter | `route_type` | Páginas que el cliente dejó de leer mientras se transmitían por partes (búsqueda, artista, disco, canción). Next las informa a `onRequestError` como `TypeError: controller[kState].transformAlgorithm is not a function`; no son errores del servidor, no dejan línea `error` y no cuentan para `ServerRenderErrors`. Next sigue imprimiendo su propia línea `⨯` en stderr |
| `app_log_events_total` | counter | `level` (`warn`, `error`) | Ritmo de problemas, también en segundo plano |
| `external_api_queue_tasks` | gauge | `service`, `lane` | Profundidad de las colas hacia MusicBrainz, Wikimedia, ListenBrainz |
| `external_api_queue_wait_seconds` | histogram | `service`, `lane` | Espera hasta el turno |
| `external_api_queue_rejections_total` | counter | `service`, `reason` | Rechazos y descartes (ADR 0065). `reason`: `foreground_wait` (una página se queda sin datos), `capped_wait` (una búsqueda superó su tope de 4 s y se queda con lo local, ADR 0096), `background_full`, `background_expired`, `shutting_down` |
| `background_tasks` | gauge | `state` (`active`, `waiting`) | Segundo plano en curso y en espera |
| `background_tasks_total` | counter | `result` | Tareas de segundo plano terminadas, bien o con error |
| `catalog_search_source_total` | counter | `type`, `source`, `reason` | Quién respondió una búsqueda de Artistas o Álbumes. `source=index` con `reason=matched`; `source=musicbrainz` con `not_configured`, `criteria`, `requested`, `not_found`, `timeout`, `error` o `paused` (tras 3 fallos seguidos, 30 s sin consultar el índice) |
| `mb_index_dump_timestamp_seconds` | gauge | — | Fecha del volcado del índice en servicio (ADR 0108). Se relee con una búsqueda, como mucho cada hora: ausente hasta la primera, y sin índice configurado |
| `background_tasks_dropped_total` | counter | `reason` | Descartes por saturación o por el apagado |
| `db_pool_size` | gauge | — | Conexiones máximas del pool de Postgres de la instancia (`DATABASE_POOL_MAX`) |
| `db_pool_queries_in_flight`, `db_pool_queries_in_flight_peak` | gauge | — | Consultas mandadas y sin terminar (incluida la espera de conexión), y su máximo desde la lectura anterior: por encima de `db_pool_size` hay cola. El pico se reinicia al leerlo, así que con dos recolectores cada uno ve solo su tramo |
| `db_pool_connections_held` | gauge | `by` (`transaction`, `reserve`) | Conexiones retenidas por una transacción abierta o una reserva |
| `process_resident_memory_bytes`, `nodejs_heap_size_*_bytes` | gauge | — | Memoria |
| `process_cpu_seconds_total` | counter | — | CPU (`rate()` = núcleos en uso) |
| `nodejs_eventloop_delay_seconds` | gauge | `quantile` | Retraso del event loop del último minuto |
| `process_start_time_seconds`, `app_shutting_down` | gauge | — | Reinicios y drenaje (ADR 0069) |

Agregar una métrica: `defineCounter` / `defineHistogram` / `registerGauge` de `@/lib/metrics`, con etiquetas de valores
acotados (nunca un id, un usuario ni una URL). Si una alerta la usa, el test de las reglas exige que exista.

Ejemplo de scraping:

```yaml
scrape_configs:
  - job_name: music-platform
    metrics_path: /api/metrics
    scrape_interval: 30s
    authorization:
      type: Bearer
      credentials_file: /etc/prometheus/music-platform-token
    static_configs:
      - targets: ["app:3000"]
```

## Alertas

Las reglas están en [`observability-alerts.yml`](./observability-alerts.yml), listas para Prometheus o Grafana: instancia
caída o reiniciándose, tasa de 5xx, errores de render, ráfagas de errores, p95 alto, event loop bloqueado, memoria, colas
hacia APIs externas saturadas, segundo plano descartado, índice de MusicBrainz viejo o sin responder y, con `postgres_exporter`, Postgres caído o sin conexiones libres.
Dos niveles: `page` (mirar ya) y `ticket` (en horario). Los umbrales son para tráfico bajo; revisarlos con datos reales.

## Uptime

Un monitor externo (fuera de la infraestructura de la app, para que avise también si cae todo):

- `GET /api/health/ready` cada minuto; alerta tras dos fallos seguidos. Da 503 si la base no responde o si la instancia drena.
- Opcional: `GET /es` buscando un texto de la página de Inicio, para detectar un render roto que la salud no ve.

## Base de datos

- Ya en la app: `statement_timeout`, `lock_timeout` e `idle_in_transaction_session_timeout` por conexión, y el contador de
  consultas por petición en desarrollo ([slow-queries.md](./slow-queries.md), [verification.md](./verification.md)).
- En el servidor: `log_min_duration_statement = 500` y `pg_stat_statements` ([slow-queries.md](./slow-queries.md)), y
  `pnpm run db:slow-queries` para el top de consultas.
- Con métricas: `postgres_exporter` publica conexiones por estado, `max_connections`, bloqueos, tamaño de tablas y, con
  `pg_stat_statements`, tiempos por consulta. postgres-js no expone el estado de su pool: la ocupación se ve del lado de
  Postgres (`pg_stat_activity`).

## Herramientas recomendadas

Ninguna está integrada: la app publica formatos estándar y cualquiera de estas las consume. Elegir al decidir el hosting.

| Necesidad | Opción recomendada | Alternativas | Notas |
|---|---|---|---|
| Métricas + alertas + paneles | **Grafana Cloud** (plan gratuito: 10k series, 14 días) con Grafana Alloy leyendo `/api/metrics` | Prometheus + Alertmanager + Grafana propios | Las reglas de `observability-alerts.yml` se cargan tal cual |
| Logs | El visor del hosting si basta; si no, **Grafana Loki** (mismo Grafana Cloud) | Better Stack Logs, Axiom | La app escribe JSON a la salida estándar: sin agente especial |
| Seguimiento de errores | **Sentry** (plan gratuito: 5k errores/mes) | **GlitchTip** (autoalojado, mismo SDK) | Se engancha en `onRequestError` y en `withErrorHandling`. Recibe datos personales: actualizar Privacidad y sus "Por definir" |
| Tracing / APM | **OpenTelemetry** con `@vercel/otel` hacia Grafana Tempo (Grafana Cloud) | Honeycomb, Jaeger | Next ya emite spans de render y de `fetch`; propagar `x-request-id` como atributo |
| Uptime | **Better Stack Uptime** o **UptimeRobot** (planes gratuitos, 1–5 min) | Grafana Synthetic Monitoring | Avisos por correo; página de estado opcional |
| Base de datos | **postgres_exporter** + `pg_stat_statements` | El panel del Postgres gestionado (Neon, Supabase, RDS) | Reglas `PostgresDown` y `PostgresConnectionsHigh` |

## Pendiente

- Elegir hosting y, con él, colector de logs, recolector de métricas, canal de alertas y monitor de uptime.
- Retención de los registros técnicos: queda en "Por definir" de Privacidad. Los registros no llevan IP ni id de cuenta,
  pero sí rutas (que pueden nombrar un perfil).
- Seguimiento de errores del navegador: los fallos solo de cliente no llegan al servidor (la pantalla de error ofrece
  avisar, `docs/05-features/error-reporting.md`).
- `requestId` en las páginas: hoy solo en la API (las páginas usan el `digest`).
- OpenTelemetry, cuando haya un backend de trazas.
