## 1. Migración

- [x] 1.1 `0100_user_content_integrity.sql`: claves foráneas del contenido de usuarios a `RESTRICT`, índices de claves foráneas y únicos `(user_id, position)`
- [x] 1.2 Espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`
- [x] 1.3 Aplicar en scratch y comprobar que borrar un álbum valorado falla y uno sin contenido se borra

## 2. Concurrencia

- [x] 2.1 `addItemToList`, `addAlbumToCamino` y el guardado de recorridos bloquean la lista; `addItemToList` sin `updated_at` manual
- [x] 2.2 `replacePinned` y `replaceProfileLinks` bloquean la fila de la persona
- [x] 2.3 Tests unitarios del bloqueo y prueba en scratch de altas y guardados simultáneos

## 3. Retención

- [x] 3.1 `recordShareEvent` poda los registros de más de 12 meses tras responder
- [x] 3.2 `scripts/db-maintenance.ts` y `pnpm run db:maintenance`
- [x] 3.3 Tests de la poda y del job

## 4. Documentación y páginas legales

- [x] 4.1 Política de privacidad (es/en): retención de 12 meses de la medición de compartir; fecha en `INFO_PAGES`
- [x] 4.2 `docs/06-operations/` (job de mantenimiento) y `docs/03-data/sql-model.md`

## 5. Verificación

- [x] 5.1 Limpiezas de los smoke tests que borren el catálogo antes que a sus usuarios
- [x] 5.2 `pnpm run smoke:ci` contra scratch
- [x] 5.3 `pnpm run verify -- --full`
