## 1. Cursor de actividad

- [x] 1.1 Módulo `src/services/feed/cursor.ts`: codificar/decodificar el cursor (validación → `400 VALIDATION_ERROR`), clave de orden en SQL con microsegundos, condición "antes del cursor" y fusión de fuentes por `(at, id)` que devuelve la página y `nextCursor`
- [x] 1.2 Tests unitarios del módulo: ida y vuelta, cursores inválidos, fusión con empates y con todas las entradas en una sola fuente
- [x] 1.3 `listCommunityActivity` por cursor (3 fuentes)
- [x] 1.4 `listFeed` por cursor (12 fuentes, incluidas las consultas compartidas de colección, wishlist y Caminos)
- [x] 1.5 `listMyRecentActivity` por cursor (9 fuentes)
- [x] 1.6 Rutas `/api/me/feed`, `/api/activity/recent` y `/api/me/recent-activity` con `cursor`; esquemas de respuesta en `schemas.ts`
- [x] 1.7 Clientes: `getFeed`, `getCommunityActivity`, `getRecentActivity`; `FeedList`, `CommunityActivitySection` y las páginas que siembran la primera página
- [x] 1.8 Actualizar los tests existentes del feed, la actividad y sus componentes
- [x] 1.9 Comprobar contra scratch que recorrer "Recientes", el feed y el rastro propio devuelve todas las entradas una sola vez

## 2. Conteos de géneros

- [x] 2.1 `childAlbumCounts` filtra la vista por `genre_id = ANY(ARRAY(...))`
- [x] 2.2 `listGenreFamilies` deduplica por hash y guarda el conteo en una caché con vigencia
- [x] 2.3 Tests de la caché de familias y medición en scratch de ambas consultas

## 3. Índices de recencia

- [x] 3.1 Migración `0099_recency_indexes.sql` con los 7 índices y el borrado del índice redundante de `rating`
- [x] 3.2 Espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`
- [x] 3.3 Aplicar en scratch y comprobar con EXPLAIN que "Recientes", el feed y las listas públicas usan los índices

## 4. Límites y consultas lentas

- [x] 4.1 `pool-config.ts`: lectores de `DATABASE_STATEMENT_TIMEOUT_MS` y `DATABASE_LOCK_TIMEOUT_MS` con sus tests; pasarlos en `src/db/index.ts`; `.env.example`
- [x] 4.2 `scripts/db-slow-queries.ts` (solo lectura) y `docs/06-operations/slow-queries.md`
- [x] 4.3 Comprobar en scratch que una sentencia que supera el límite se cancela

## 5. Documentación y verificación

- [x] 5.1 `docs/04-api/contracts.md` con el contrato por cursor de las tres rutas
- [x] 5.2 `pnpm run typecheck`, `pnpm run lint`, `pnpm run verify` y `pnpm run build`
