## Why

La auditoría de base de datos del 2026-11-30 encontró cuatro problemas de prioridad alta. Uno es de funcionamiento: el feed
de seguidos, "Recientes" de `/activity` y "Tu rastro reciente" pierden elementos al pasar de página (en scratch, 11 de 67
valoraciones públicas alcanzables con "cargar más"). Los otros tres son de rendimiento y de operación y crecen con el
catálogo o la actividad: los conteos de géneros recorren la vista `release_group_effective_genre` entera (hasta 642 ms y
ordenación en disco en cada visita a Explorar), faltan índices para "lo más reciente" en `rating`, `review`, `comment` y
`user_list`, y no hay límite de tiempo por sentencia ni forma de ver las consultas lentas.

## What Changes

- **BREAKING (contrato de API)** `GET /api/me/feed`, `GET /api/activity/recent` y `GET /api/me/recent-activity` paginan por
  cursor: aceptan `cursor` (opaco) en lugar de `page` y responden `{ entries, pageSize, nextCursor, hasNext }`. El cursor
  es la posición de la última entrada devuelta (marca de tiempo en microsegundos + id), y cada fuente lee solo lo que hay
  antes de él: ninguna entrada se pierde ni se repite al cargar más. Los clientes (`/me/feed`, `/activity`, Inicio) pasan
  a seguir `nextCursor`.
- Los conteos de álbumes por subgénero de la página de género filtran la vista por la lista de géneros del subárbol (usa el
  índice) en vez de unirla con el árbol; el conteo de álbumes por familia de Explorar y `/caminos` deduplica por hash y se
  guarda en una caché en memoria con vigencia, como ya hacen los géneros y las carátulas de familia.
- Migración nueva con índices por fecha: `rating` y `review` por `(updated_at DESC, id DESC)` y por autor + fecha,
  `comment` por `(created_at DESC, id DESC)` y por autor + fecha, `user_list` por `(updated_at DESC, id DESC)`.
- El pool de Postgres fija `statement_timeout` y `lock_timeout` por conexión, configurables por variable de entorno; la
  documentación de operaciones explica cómo activar el registro de consultas lentas en el servidor y un script lista las
  más costosas desde `pg_stat_statements` cuando está instalado.

## Goals

- Que "cargar más" en las tres superficies recorra toda la actividad visible, sin huecos ni duplicados.
- Que las lecturas de "lo más reciente" y los conteos de géneros no recorran tablas o vistas enteras en cada visita.
- Que una sentencia descontrolada no retenga una conexión del pool indefinidamente y que las lentas se puedan encontrar.

## Non-Goals

- Los hallazgos de prioridad media y baja de la auditoría (FKs sin índice, carreras en posiciones de listas, cascadas desde
  el catálogo, retención, `OFFSET` en el resto de listados): quedan para otro cambio.
- Materializar la vista de géneros efectivos o cambiar su definición.
- Cambiar qué entradas muestra cada superficie, su orden, sus filtros o su presentación.
- Activar `pg_stat_statements` o el registro de consultas lentas en un servidor concreto: es configuración del servidor.

## Capabilities

### New Capabilities

- `database-operations`: límites de tiempo por sentencia y de espera de bloqueos en las conexiones de la aplicación, y forma
  documentada de encontrar las consultas lentas.

### Modified Capabilities

- `activity-feed`: el feed de seguidos pagina por cursor (`{ entries, pageSize, nextCursor, hasNext }`) y garantiza que
  recorrer las páginas devuelve cada entrada visible una sola vez.
- `community-activity`: "Recientes" y "Tú" paginan por cursor con la misma garantía.

## Impact

- Servicios: `src/services/feed/feed.ts`, `src/services/activity/community-activity.ts`, `src/services/home/home.ts`,
  `src/services/genres/page.ts`, `src/services/discovery/discovery.ts`; módulo nuevo de cursor en `src/services/feed/`.
- API: `src/app/api/me/feed`, `src/app/api/activity/recent`, `src/app/api/me/recent-activity`; esquemas en
  `src/lib/api/schemas.ts`; clientes en `src/lib/api/{diary,home}.ts`; componentes `FeedList`, `CommunityActivitySection` y
  las páginas que siembran la primera página.
- Base de datos: migración `0099_recency_indexes.sql` + espejo en `src/db/schema.ts` + `docs/03-data/sql-model.md`.
- Conexión: `src/db/pool-config.ts`, `src/db/index.ts`, `.env.example`.
- Documentación: `docs/04-api/contracts.md`, `docs/06-operations/` (consultas lentas), script `scripts/db-slow-queries.ts`.
