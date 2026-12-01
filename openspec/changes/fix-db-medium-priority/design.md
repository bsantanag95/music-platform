## Context

Segunda parte de la auditoría de base de datos del 2026-11-30 (la prioridad alta fue `fix-db-high-priority`). Hoy:

- 52 claves foráneas desde `release_group`, `recording` y `artist` son `ON DELETE CASCADE`, incluidas todas las del contenido
  de usuarios. Ningún código de la app borra filas del catálogo; solo lo hacen las limpiezas de los smoke tests.
- `addItemToList`, `addAlbumToCamino` y el guardado de recorridos calculan la posición con `max(position) + 1` sin bloqueo.
  `user_list_item (list_id, position)` es única diferible: la segunda de dos altas simultáneas falla al confirmar.
- `replacePinned` y `replaceProfileLinks` hacen "borrar todo e insertar" en una transacción sin bloqueo. En READ COMMITTED, el
  `DELETE` de la segunda no ve las filas que la primera insertó, así que quedan las dos tandas.
- Las notificaciones solo se podan al abrir la bandeja; `share_event` no tiene retención; nada borra los tokens de cambio de
  email ni los alias vencidos de quien no vuelve a renombrarse; `db:cleanup-sessions` existe pero cubre menos.

## Goals / Non-Goals

**Goals:** integridad del contenido de usuarios frente al catálogo, concurrencia segura en listas y perfil, índices en las
claves que se recorren, retención aplicada.

**Non-Goals:** fusión de duplicados del catálogo, programar el job en un servidor, prioridad baja de la auditoría.

## Decisions

### D1. `RESTRICT` solo en el contenido de la gente

Pasan a `ON DELETE RESTRICT` las claves foráneas hacia el catálogo de: `rating`, `review`, `comment`, `favorite`,
`listen_entry`, `collection_entry`, `wanted_entry`, `want_to_listen_entry`, `user_list_item`, `user_pinned_item`,
`user_list.journey_artist_id`, `artist_follow`, `concert_entry`, `release_group_genre_vote`, `discography_preference`,
`discography_share`, `year_top` y `year_hidden`. Siguen en cascada las derivadas del catálogo (créditos, ediciones,
semillas, herencia de géneros, enlaces y textos del artista, pertenencias) y `notification.release_group_id`: un aviso sin
disco no tiene sentido y no es contenido de nadie.

`RESTRICT` (no `NO ACTION`) para que falle en el acto, sin depender de si la restricción se difiere. La migración redefine
cada clave con el mismo nombre (`DROP CONSTRAINT` + `ADD CONSTRAINT`).

- *Alternativa: `SET NULL`.* Dejaría valoraciones sin objetivo, que violan los `CHECK` de "un objetivo exacto". Descartada.

Las limpiezas de los smoke tests que borran el catálogo antes que a sus usuarios de prueba pasan a borrar primero a los
usuarios (cuya cascada se lleva su contenido) y después el catálogo sintético.

### D2. Índices en claves foráneas

Para que `RESTRICT` y las cascadas no recorran tablas, y para "listas que contienen este disco":

- `user_list_item` y `user_pinned_item`: uno por columna de objetivo, parciales (`WHERE col IS NOT NULL`): son columnas
  excluyentes, casi todas nulas.
- `year_top.release_group_id`, `year_hidden.release_group_id`.
- `notification`: `actor_id`, `comment_id`, `follow_id`, `list_id`, `moderation_action_id`, `release_group_id`,
  `award_ceremony_id` (parciales). Los únicos existentes empiezan por `recipient_id` y no sirven al borrar un comentario,
  una lista o un seguimiento.
- `content_report` (`comment_id`, `review_id`, `concert_id`, `user_id`), `moderation_action.user_id`,
  `rating_highlight.rating_id`, `listen_entry_highlight.listen_entry_id`, `user_list_pin.list_id`,
  `release_calendar_entry.release_group_id`, `award_nomination.anchor_release_group_id` (parcial).

No se indexan las columnas de auditoría (`moderated_by`, `editorial_*`, `granted_by`…): solo se tocan al borrar una cuenta.

### D3. Bloqueo de la fila padre con `FOR NO KEY UPDATE`

Las altas de listas, Caminos y recorridos abren una transacción, bloquean la fila de `user_list` con
`SELECT … FOR NO KEY UPDATE`, calculan `max(position)` e insertan. El guardado de destacados y enlaces bloquea la fila de
`app_user` igual antes de borrar e insertar. `FOR NO KEY UPDATE` serializa a quienes escriben el mismo padre sin chocar con
los `FOR KEY SHARE` que toman las inserciones de otras tablas que referencian esa fila (un `FOR UPDATE` sí chocaría).

`UNIQUE (user_id, position)` en `user_pinned_item` y `user_profile_link` hace que la base garantice el resultado aunque un
código futuro olvide el bloqueo. Hoy no hay duplicados (comprobado en scratch y en la base de desarrollo).

- *Alternativa: reintentar ante `23505`.* Esconde la carrera en vez de evitarla y no cubre el caso de los destacados.

`addItemToList` toca la lista con una actualización real (`title = title`) en vez de escribir `updated_at`: lo estampa el
trigger, como en Caminos y recorridos (regla de AGENTS.md).

### D4. Retención en código y job de mantenimiento

- `recordShareEvent` registra y luego, con `after()`, borra los de más de 12 meses (índice `created_at` ya existente). Así la
  promesa de la política de privacidad no depende de que alguien programe el job. Si `after()` no está disponible (scripts),
  el borrado se omite.
- `scripts/db-maintenance.ts` (`pnpm run db:maintenance`): notificaciones de todas las bandejas con la misma regla que
  `pruneNotifications` (que pasa a compartir el criterio), sesiones, tokens de contraseña, de verificación y de cambio de
  email vencidos, alias vencidos y `share_event` de más de 12 meses. Imprime el número de filas por tipo. `db:cleanup-sessions`
  se mantiene como está.

## Risks / Trade-offs

- [Una limpieza manual futura del catálogo falla] → Es el objetivo: obliga a decidir qué hacer con el contenido. El error
  nombra la clave foránea.
- [Un smoke test no actualizado falla al limpiar] → se corre `smoke:ci` completo contra scratch en este cambio.
- [Bloquear la fila de la lista alarga la transacción] → es una lectura de `max` y un `INSERT`, sin red dentro (ADR 0063).
- [La migración reescribe 40 claves foráneas] → con `ADD CONSTRAINT` normal Postgres valida cada una recorriendo la tabla;
  las tablas son pequeñas y corre en una transacción.

## Migration Plan

`pnpm run db:migrate` aplica `0100`. Reversión: volver a `ON DELETE CASCADE` las mismas claves, borrar los índices y los
únicos nuevos.

## Open Questions

Ninguna.
