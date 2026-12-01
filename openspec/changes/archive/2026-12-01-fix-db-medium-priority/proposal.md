## Why

La auditoría de base de datos del 2026-11-30 dejó cuatro problemas de prioridad media tras corregir los de prioridad alta
(`fix-db-high-priority`). Borrar un álbum, artista o canción del catálogo borra en cascada, sin aviso, las valoraciones,
reseñas, listas y demás contenido que la gente escribió sobre él. Dos escrituras simultáneas sobre la misma lista o el
mismo perfil pueden fallar o dejar datos duplicados. Faltan índices en claves foráneas que se recorren al borrar o al
buscar "listas que contienen este disco". Y varias tablas crecen sin límite: las notificaciones de quien no abre su bandeja,
los tokens y alias vencidos que nada limpia, y la medición de compartir, que no tenía retención.

## What Changes

- **BREAKING (integridad):** las claves foráneas del contenido de la gente hacia `release_group`, `recording` y `artist`
  pasan de `ON DELETE CASCADE` a `ON DELETE RESTRICT`. Borrar una entidad del catálogo con contenido de usuarios falla en
  vez de borrarlo. Los datos derivados del catálogo (créditos, ediciones, géneros, notificaciones) siguen en cascada.
- Índices en las claves foráneas que se recorren al borrar o al leer: objetivos de `user_list_item` y `user_pinned_item`,
  `year_top`, `year_hidden`, las de `notification`, `content_report`, `moderation_action`, los resaltados y otras.
- Añadir a una lista, a un Camino o a un recorrido bloquea la fila de la lista mientras calcula la posición: dos altas
  simultáneas ya no chocan. Guardar los destacados o los enlaces del perfil bloquea la fila del usuario y la base exige
  `UNIQUE (user_id, position)`: dos guardados simultáneos ya no se duplican ni superan el máximo.
- `addItemToList` deja de escribir `updated_at` a mano: lo estampa el trigger, como en el resto de la app.
- Retención: la medición de compartir conserva 12 meses (cada registro nuevo poda, tras responder, los de más de un año). Un
  job de mantenimiento (`pnpm run db:maintenance`) aplica a todas las bandejas la retención de notificaciones ya prometida
  y borra sesiones, tokens (incluidos los de cambio de email) y alias de usuario vencidos.
- Política de privacidad (ambos idiomas): la medición de compartir se conserva 12 meses.

## Goals

- Que ninguna operación sobre el catálogo pueda borrar contenido de la gente sin que alguien lo decida explícitamente.
- Que las escrituras concurrentes sobre una misma lista o perfil sean seguras sin depender de la suerte.
- Que las tablas que crecen con el uso tengan índices en sus claves y una retención aplicada.

## Non-Goals

- Fusionar entidades duplicadas del catálogo (moviendo su contenido): no existe hoy; `RESTRICT` es lo que la obliga a hacerse
  bien el día que exista.
- Programar el job de mantenimiento en un servidor concreto: es operación.
- Los hallazgos de prioridad baja (tope de `page` en `parsePagination`, índices redundantes).
- Índices en columnas de auditoría que solo se tocan al borrar una cuenta (`moderated_by`, `editorial_*`).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `database-operations`: integridad del contenido de usuarios frente a borrados del catálogo, escrituras concurrentes seguras
  en listas y perfil, y job de mantenimiento con retención.
- `share-events`: retención de 12 meses.

## Impact

- Base de datos: migración `0100_user_content_integrity.sql` + espejo en `src/db/schema.ts` + `docs/03-data/sql-model.md`.
- Servicios: `src/services/lists/lists.ts`, `src/services/camino/camino.ts`, `src/services/artist-journeys/artist-journeys.ts`,
  `src/services/profiles/showcase.ts`, `src/services/profiles/identity.ts`, `src/services/share/events.ts`,
  `src/services/notifications/read.ts`; script nuevo `scripts/db-maintenance.ts`.
- Smoke tests cuya limpieza borra el catálogo antes que a sus usuarios de prueba: cambia el orden de la limpieza.
- Páginas legales: `messages/{es,en}/legal.json` (retención) y la fecha de Privacidad en `src/lib/info-pages.ts`.
