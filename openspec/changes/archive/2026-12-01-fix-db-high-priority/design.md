## Context

La auditoría de base de datos del 2026-11-30 (EXPLAIN ANALYZE de 106 sentencias de las páginas principales contra
`music_platform_scratch`) dejó cuatro hallazgos de prioridad alta:

1. **Paginación por fusión que pierde entradas.** `listFeed` (12 fuentes), `listCommunityActivity` (3) y
   `listMyRecentActivity` (9) piden a cada fuente `LIMIT pageSize + 1` sin desplazamiento, fusionan en memoria y recortan
   `slice((page - 1) * pageSize, …)`. Desde la página 2 ya no hay filas que recortar: con el filtro de valoraciones,
   "Recientes" llega a 11 de 67.
2. **Conteos de géneros sobre la vista entera.** `release_group_effective_genre` une los géneros explícitos (con
   `row_number()` para la posición) y los heredados (108 000 filas en scratch). Filtrar por un `genre_id` constante usa el
   índice de `release_group_inherited_genre` (32 ms), pero `childAlbumCounts` la une con un CTE recursivo y
   `listGenreFamilies` cuenta todas las familias: el planificador calcula la vista completa y ordena en disco
   (186–392 ms y 642 ms). `listGenreFamilies` corre en cada visita a Explorar y `/caminos`, sin caché.
3. **Sin índices de recencia** en `rating`, `review`, `comment` y `user_list`: cada vista de `/activity`, Inicio y el feed
   recorre y ordena la tabla.
4. **Sin límites ni visibilidad**: `statement_timeout = 0`, `lock_timeout = 0`, `log_min_duration_statement = -1` y sin
   `pg_stat_statements`. El pool es de 5 conexiones por proceso (ADR 0063).

## Goals / Non-Goals

**Goals:**

- Paginación completa y estable en las tres superficies de actividad.
- Que los conteos de géneros no calculen la vista entera en cada visita.
- Índices que sirvan el orden "más reciente primero" global y por autor.
- Que ninguna sentencia retenga una conexión sin límite, y que las lentas se puedan encontrar.

**Non-Goals:**

- Hallazgos de prioridad media y baja (FKs sin índice, carreras, cascadas, retención, `OFFSET` en otros listados).
- Cambiar la definición de la vista de géneros o materializarla.
- Cambiar qué se muestra, su orden o su presentación.

## Decisions

### D1. Cursor por `(marca de tiempo en microsegundos, id)`, no `LIMIT` creciente

Cada fuente lee `WHERE (columna_de_orden, id) < (cursor.at, cursor.id) ORDER BY columna_de_orden DESC, id DESC LIMIT
pageSize + 1`; la fusión ordena por la misma clave y devuelve `pageSize` entradas, y el cursor siguiente es la clave de la
última devuelta. Cada página cuesta lo mismo sea cual sea su profundidad y los índices de D3 la resuelven con una búsqueda.

- *Alternativa: `LIMIT page * pageSize + 1` por fuente.* Corrige el hueco sin cambiar el contrato, pero cada página trae
  todas las anteriores de cada fuente (12 × 401 filas en la página 20 del feed). Descartada.
- *Alternativa: tabla de eventos.* Resuelve la composición en una consulta, pero es un cambio de modelo de datos que la
  auditoría no pide.

La clave se lee en SQL como texto (`to_char(col AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`), no desde
`Date.toISOString()`: JavaScript recorta a milisegundos y Postgres guarda microsegundos, así que comparar con el valor
recortado saltaría las entradas del mismo milisegundo. El texto en UTC con ancho fijo ordena igual que la marca de tiempo, y
los UUID en minúsculas ordenan igual en JavaScript que en Postgres (`uuid` compara bytes), así que la fusión en memoria y
el `WHERE` de cada fuente usan exactamente el mismo orden. El empate entre fuentes distintas en el mismo microsegundo lo
desempata el id, que es único entre tablas.

El cursor viaja como `base64url` de `{ at, id }`; al decodificarlo se valida el formato (fecha y UUID) y uno inválido es
`400 VALIDATION_ERROR`. Los Caminos completados ordenan por una expresión (`CAMINO_COMPLETED_AT_SQL`): la condición del
cursor se aplica sobre la misma expresión.

El cambio es **BREAKING** para las tres rutas (`page` → `cursor`, `page` → `nextCursor` en la respuesta). Sus únicos
clientes son los de la propia app (`useInfiniteQuery` en `FeedList` y `CommunityActivitySection`, y la pestaña "Tú"), que
cambian en el mismo commit: `initialPageParam: null`, `getNextPageParam: (last) => last.nextCursor ?? undefined`.

### D2. Conteos de géneros: filtrar por lista de géneros y cachear el conteo por familia

- `childAlbumCounts` filtra la vista con `e.genre_id = ANY(ARRAY(SELECT id FROM sub))`. Con un arreglo, Postgres empuja el
  filtro a la rama heredada de la vista y usa `idx_release_group_inherited_genre_genre`: 58 ms y sin ordenar en disco,
  frente a 186–392 ms.
- `listGenreFamilies` necesita contar todas las familias, así que siempre recorre la vista (≈190 ms solo leerla). Se
  deduplica por hash (`SELECT DISTINCT family_key, release_group_id` y luego `count(*)`, 360 ms en vez de 642 ms y sin
  disco) y el resultado se guarda en una caché en memoria con vigencia (`createTtlCache`, 6 h), igual que
  `listFamilyGenres` y las carátulas de familia. El número solo ordena y filtra familias vacías; un retraso de horas no se
  nota.
- *Alternativa: materializar la vista.* Resolvería todas las lecturas de golpe, pero exige mantenerla al día en cada voto,
  semilla e ingesta. Queda fuera de este cambio.

### D3. Índices de recencia

Migración `0099_recency_indexes.sql`:

| Tabla | Índice | Sirve a |
| --- | --- | --- |
| `rating` | `(updated_at DESC, id DESC)` | "Recientes" global |
| `rating` | `(user_id, updated_at DESC, id DESC)` | feed y rastro propio por autor |
| `review` | `(updated_at DESC, id DESC)` | "Recientes" global |
| `review` | `(user_id, updated_at DESC, id DESC)` | feed, rastro propio y reseñas de un perfil |
| `comment` | `(created_at DESC, id DESC)` | "Recientes" global |
| `comment` | `(user_id, created_at DESC, id DESC)` | feed, rastro propio; cubre también la FK `comment.user_id` |
| `user_list` | `(updated_at DESC, id DESC)` | listas públicas recientes de Inicio |

Las columnas coinciden con el `ORDER BY` y con la condición de cursor de D1, así que cada página es una búsqueda en el
índice. `rating (user_id)` queda redundante con el índice por autor + fecha y se borra en la misma migración. `CREATE INDEX`
sin `CONCURRENTLY`: `pnpm run db:migrate` corre cada migración en una transacción y las tablas son pequeñas.

### D4. Límites por conexión y consultas lentas en el servidor

`postgres(...)` recibe `connection: { statement_timeout, lock_timeout }` además del `idle_in_transaction_session_timeout`
de ADR 0063, leídos con el mismo patrón de `parsePoolMax` (`DATABASE_STATEMENT_TIMEOUT_MS`, por defecto 30 000;
`DATABASE_LOCK_TIMEOUT_MS`, por defecto 10 000). 30 s es holgado para una petición web y para los scripts de
mantenimiento que pasan por `@/db`; quien necesite más lo sube con la variable. `migrate.ts` abre su propio cliente y no
se ve afectado.

El tiempo de cada consulta no se mide en la aplicación: el logger de Drizzle se llama antes de ejecutar y no recibe la
duración, y envolver el cliente de `postgres` sería frágil. Lo hace Postgres, que es la fuente fiable:
`log_min_duration_statement` y `pg_stat_statements` se documentan en `docs/06-operations/slow-queries.md`, y
`scripts/db-slow-queries.ts` lista el top por tiempo total desde la extensión (solo lectura).

## Risks / Trade-offs

- [`lock_timeout` corta la espera de `pg_advisory_xact_lock` de `entity-sync`] → ADR 0063 dejó esas transacciones cortas,
  sin red dentro; 10 s es varias veces su duración. Si una ingesta legítima lo supera, el error es explícito y la próxima
  visita reintenta.
- [Un script de mantenimiento con una sentencia de más de 30 s falla] → `DATABASE_STATEMENT_TIMEOUT_MS` lo sube para esa
  ejecución; queda documentado.
- [Cambio de contrato en tres rutas] → solo las consume la propia app, que cambia en el mismo commit. Una pestaña abierta
  con la versión anterior recibiría `400` al cargar más con `page`; recargar lo resuelve.
- [La caché de familias muestra conteos de hasta 6 h de antigüedad] → solo ordenan y ocultan familias vacías.
- [Una entrada cambia de fecha mientras se pagina] (una valoración editada sube su `updated_at`) → reaparece arriba en la
  próxima carga desde cero, no dentro del recorrido en curso; es el comportamiento esperado de un cursor.

## Migration Plan

1. `pnpm run db:migrate` aplica `0099` (crea 7 índices, borra `idx_rating_user`). Reversión: borrar los índices nuevos y
   recrear `idx_rating_user`.
2. El despliegue del código y del contrato va junto; sin pasos manuales.
3. `pg_stat_statements` y `log_min_duration_statement` se activan en el servidor siguiendo `slow-queries.md`, cuando
   haya servidor de producción.

## Open Questions

Ninguna.
