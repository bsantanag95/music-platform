## 1. Esquema y reglas puras

- [x] 1.1 Migración `0106` (confirmar que el número sigue libre): `artist.photo_origin`, columnas y reglas de
      `photo_suggestion` en `catalog_report`, índice único, acciones de curación nuevas
- [x] 1.2 Espejo en `src/db/schema.ts` y listas cerradas en `src/lib/catalog-reports.ts`
- [x] 1.3 `parseCommonsFileUrl` (función pura) con tests y tests de propiedades
- [x] 1.4 Reglas de formato y tamaño sobre `decidePhoto`; `getImageInfo` pide `mime` y `size`

## 2. Sugerir

- [x] 2.1 Servicio de verificación en Commons (primer plano, `503` si no responde)
- [x] 2.2 `POST /api/catalog-reports/photo-preview` con permiso de reportar y tope por persona y hora
- [x] 2.3 Alta de `photo_suggestion` en el servicio de reportes: artista admitido, bloqueo, foto ya puesta, repetidos y
      tope diario
- [x] 2.4 Esquemas, códigos de error, mensajes y tests de rutas

## 3. Revisar y publicar

- [x] 3.1 La cola devuelve los datos de la sugerencia y la foto actual del artista, en lote
- [x] 3.2 `POST /api/curation/reports/{id}/photo`: verificar, escribir, cerrar, registrar y avisar en un paso
- [x] 3.3 El cierre genérico rechaza `photo_applied` y `corrected` en sugerencias; aviso con enlace al artista
- [x] 3.4 Volver a la foto automática: servicio, ruta y tests

## 4. Sincronización y retiro

- [x] 4.1 La actualización respeta la foto elegida, la reverifica por su archivo (con o sin Wikidata) y no pisa cambios
      concurrentes
- [x] 4.2 El retiro a pedido devuelve el origen a `wikidata`
- [x] 4.3 Tests de la sincronización y revisión del backfill de perfiles

## 5. Interfaz

- [x] 5.1 Diálogo "Sugerir una foto" con vista previa y confirmación; entradas en artista con y sin foto
- [x] 5.2 Consola de curación: miniatura propuesta junto a la actual, publicar y rechazar
- [x] 5.3 "Volver a la foto automática" en la página del artista para quien cura
- [x] 5.4 Textos en español e inglés y `i18n:client-messages`; tests de componentes

## 6. Documentación y textos públicos

- [x] 6.1 ADR nuevo (confirmar el número) y su entrada en `docs/README.md`
- [x] 6.2 `business-rules.md`, `domain-model.md`, `sql-model.md`, `data-licensing.md`, `contracts.md`, `errors.md`,
      `05-features/catalog-reports.md` y `smoke-tests.md`
- [x] 6.3 `/help` y `/about/data-sources` en ambos idiomas, con sus fechas

## 7. Verificación

- [x] 7.1 Smoke test `scripts/smoke-test-artist-photo-suggestions.ts` (Commons simulado) y su entrada en la lista del CI
- [x] 7.2 Smoke tests relacionados (`catalog-reports`, `artist-profile`, `notifications`) contra una BD de scratch
- [x] 7.3 `pnpm run verify -- --full` sobre el árbol final y flujos E2E
- [x] 7.4 Recorrido en el navegador: sugerir con un archivo real, publicar, ver el aviso y volver a la automática, en
      escritorio y móvil
