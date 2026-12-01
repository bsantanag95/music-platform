## 0. Preparación

- [x] 0.1 Crear el worktree y la rama `feature/catalog-data-reports` desde `main`, copiar `.env` y llevar allí esta
      carpeta de OpenSpec
- [x] 0.2 Confirmar el siguiente número de migración libre contra `main` y las demás ramas

## 1. Datos

- [x] 1.1 Migración nueva: `catalog_report` con sus `CHECK` por tipo (`IS NOT NULL` explícito), índice único parcial de
      abiertos, índices de la cola y de objetivo, y trigger de `updated_at`
- [x] 1.2 En la misma migración: `catalog_curation_action`, y `notification.catalog_report_id` con su tipo, restricciones
      y único parcial
- [x] 1.3 Espejo en `src/db/schema.ts` (`*Row`, `NOTIFICATION_KINDS`)

## 2. Reportar (servicio y API)

- [x] 2.1 Esquemas Zod en `src/lib/api/schemas.ts`: tipos, campos por ficha sin géneros, enlace `http`/`https`
- [x] 2.2 `src/services/catalog-reports/`: crear con los requisitos de cuenta, tope diario y repetidos; códigos de error
      nuevos
- [x] 2.3 `POST /api/catalog-reports` con `withErrorHandling`
- [x] 2.4 Incluir los reportes en `data-export.ts` (subir la versión del formato)
- [x] 2.5 Tests del servicio y la ruta (requisitos, tope, repetidos, validación, exportación)

## 3. Actualizar desde la fuente

- [x] 3.1 `musicbrainz.getReleaseGroup` en el cliente único, con su mapeo y test
- [x] 3.2 `refreshArtistFromSource`: tres pasos con resultado propio; nombre, desambiguación y tipo solo en este camino
- [x] 3.3 `refreshAlbumFromSource`: leer todo, luego escribir en una transacción corta con candado (ADR 0063); reemplazo
      de créditos del disco y, por edición ingerida, de pistas, créditos de grabación, personal y obras
- [x] 3.4 Casos de fusión en la fuente y ficha sin identificador (`409 CATALOG_REFRESH_UNAVAILABLE`)
- [x] 3.5 Tests: pista corregida, grabación valorada que sale, atribución movida, fallo sin escrituras, foto retirada,
      repetir es idempotente
- [x] 3.6 Revisar consultas por petición (`[db] … posible N+1`) en ambas actualizaciones — sin avisos en la cola ni en las rutas; la cola consulta por lote; las pistas se escriben una a una, como en la ingesta (revisado a mano: la actualización corre fuera del contexto de la petición y el contador no la ve)

## 4. Curación (servicio y API)

- [x] 4.1 Permiso `catalog.curate` en `permissions.ts` (solo `admin`) con su test
- [x] 4.2 Consulta de la cola paginada con filtros y conteo de abiertos por ficha, por lote
- [x] 4.3 Cambios de estado y cierre atómicos, con auditoría y `409 CATALOG_REPORT_CLOSED`
- [x] 4.4 Rutas `/api/curation/reports`, `/api/curation/reports/{id}` y `/api/curation/refresh`
- [x] 4.5 Tests de permisos, transiciones, cierres simultáneos y auditoría

## 5. Avisos

- [x] 5.1 Evento `catalog_report` en `emit.ts` (sin actor, no desactivable, nunca a quien cierra el propio)
- [x] 5.2 Lectura en `read.ts` y fila del aviso en la campana y en `/me/notifications`
- [x] 5.3 Tests de emisión, lectura y preferencias

## 6. Interfaz

- [x] 6.1 Diálogo "Reportar un dato" compartido, con acceso HTTP por `src/lib/api/`, estados de envío y errores por código
- [x] 6.2 Entradas en artista, álbum y canción, y "Falta un disco" en la discografía (solo con sesión)
- [x] 6.3 "¿No encuentras un artista?" en la búsqueda, con la guía de MusicBrainz antes del formulario
- [x] 6.4 Página `/curation`: cola, filtros, actualizar con su resumen, elegir disco en reportes de canción, cerrar
- [x] 6.5 Enlace del header para `catalog.curate`
- [x] 6.6 Textos en `messages/{es,en}`, `pnpm run i18n:client-messages` y tests de componentes

## 7. Documentación y textos públicos

- [x] 7.1 ADR 0064 (reportes de datos y curación desde la fuente) y su entrada en `docs/README.md`
- [x] 7.2 `docs/05-features/catalog-reports.md` con las fases siguientes pendientes
- [x] 7.3 `business-rules.md`, `domain-model.md`, `sql-model.md`, `contracts.md` y `errors.md`
- [x] 7.4 Ayuda, Fuentes de datos y Privacidad en `es` y `en`, con fechas en `src/lib/info-pages.ts`, sin prometer plazos
      ni resultados
- [x] 7.5 `feature-map.md`: actualizar si cambia un flujo cubierto

## 8. Verificación

- [x] 8.1 Smoke test `scripts/smoke-test-catalog-reports.ts` con `runSmoke`: restricciones de la base, repetidos,
      actualización de un álbum con pistas cambiadas y limpieza de fixtures; sumarlo a `ci-list.ts` y a
      `smoke-tests.md`
- [x] 8.2 Aplicar la migración y correr los smoke tests de catálogo contra una BD de scratch
- [x] 8.3 `pnpm run typecheck && pnpm run lint && pnpm run build && pnpm test`
- [x] 8.4 Recorrido en el navegador: reportar desde cada entrada, curar, actualizar, cerrar y ver el aviso, en móvil y
      escritorio
- [x] 8.5 `pnpm run verify` sobre el árbol final
