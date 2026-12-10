## 1. Spike (antes de escribir código)

- [x] 1.1 Verificar en MusicBrainz la búsqueda de ediciones por artista y formato (`/ws/2/release?query=arid:… AND format:…`): sintaxis, que cada resultado trae su `release-group`, y cobertura con los 10 artistas de design D2; resultados en design.md (D2)
- [x] 1.2 Medir, sobre esas ediciones de video, cuántas traen relaciones de URL de streaming/compra y de qué dominios; ajustar la lista de proveedores si hace falta
- [x] 1.3 Confirmar los nombres exactos de los formatos de video y de los tipos de relación de URL de ediciones en MusicBrainz

## 2. Datos

- [x] 2.1 Migración nueva (siguiente número libre): `release_group.has_video` (NULL), `artist.videos_synced_at`, tablas `watch_link` y `watch_link_click_daily` con sus CHECK, únicos e índices, y ampliar el CHECK de `catalog_curation_action` con `add_watch_link`, `hide_watch_link`, `remove_watch_link`
- [x] 2.2 Espejo en `src/db/schema.ts` (tipos `*Row`) y `docs/03-data/sql-model.md`
- [x] 2.3 Aplicar la migración en la BD de scratch

## 3. Marca de video

- [x] 3.1 `isVideoFormat` y familia `video` en `edition-formats.ts`, con test que fija la lista de formatos
- [x] 3.2 Función pura que decide `has_video` a partir de las ediciones (oficiales + representativa), con tests (DVD, solo CD, CD+DVD, bootleg)
- [x] 3.3 Escribir `has_video` al sincronizar ediciones
- [x] 3.4 Método de búsqueda de ediciones de video por artista en `src/services/musicbrainz/client.ts` (mapper + contrato de proveedor)
- [x] 3.5 Sincronización por artista: marca solo `true` en discos existentes, tope 500 ediciones, `videos_synced_at` a 30 días, programada con `scheduleBackground` desde la discografía; tests con la cola saturada y discos ausentes

## 4. Enlaces "Dónde verlo"

- [x] 4.1 `watchProviderFor(url, officialHost)` y tipo de oferta por defecto, puras, con tests (dominios permitidos, subdominios, http, hosts parecidos)
- [x] 4.2 Sumar `url-rels` a `browseReleasesByReleaseGroup` y mapear las relaciones de ediciones oficiales con video a enlaces candidatos
- [x] 4.3 Reemplazo de los enlaces `musicbrainz` del disco al sincronizar ediciones, respetando ocultos y sin tocar los de quien cura (transacción)
- [x] 4.4 Lectura de enlaces visibles para la página del disco en una consulta por lote (sin avisos de N+1)

## 5. API

- [x] 5.1 `GET /api/out/watch/[id]`: 302, 404 para ocultos o inexistentes, conteo diario con `ON CONFLICT`, sin HEAD ni bots, `Cache-Control: no-store`; tests del handler
- [x] 5.2 `POST /api/catalog/release-groups/[id]/watch-links` y `DELETE …/watch-links/[linkId]` con `catalog.curate`, `readJsonBody`, Zod, errores `WATCH_LINK_PROVIDER_NOT_ALLOWED`, `WATCH_LINK_DUPLICATE`, `WATCH_LINK_NOT_VIDEO`, registro en `catalog_curation_action`; tests
- [x] 5.3 Esquemas de respuesta, llamadas por `apiFetch`, `pnpm run api:contracts`; `docs/04-api/contracts.md` y `errors.md` (incluido el tipo nuevo de reporte); `docs/05-features/catalog-reports.md` con el tipo y su revisión

## 5b. Sugerencias de la comunidad

- [x] 5b.1 `watch_link_suggestion` en `src/lib/catalog-reports.ts` y en los esquemas Zod de `POST /api/catalog-reports` (URL con `watchProviderFor`, disco video, duplicado visible); códigos de resolución `link_published` y `not_an_official_source`
- [x] 5b.2 Migración (la misma de 2.1 o una siguiente): CHECK de tipo y de códigos, exigencias por tipo (disco y URL obligatorios) y índice parcial de abiertos con la URL normalizada; espejo en `schema.ts` y `sql-model.md`
- [x] 5b.3 Acción "Publicar enlace" en la cola de `/curation` para ese tipo (tipo de oferta, crea `watch_link` `community`, cierra `link_published`, registra `add_watch_link`) y rechazo con los códigos; `already_available` si ya está publicada; tests de servicio y de handler
- [x] 5b.4 Descarga de datos y borrado de cuenta cubren el nuevo tipo (ya lo hacen por ser reportes; test que lo fije)
- [x] 5b.5 Botón y diálogo "Sugerir un enlace" en el bloque "Dónde verlo" (con y sin enlaces, solo con sesión), con el mensaje de fuentes oficiales y legales y los errores por `ApiError.code`; tests de componente

## 6. UI

- [x] 6.1 Bloque "Dónde verlo" (Server Component) en la portada del video: grupos por tipo, máximo 8 + "Ver N más", aviso por país, estado vacío con atajo a Pendiente; "Video en vivo" en la identidad
- [x] 6.2 Control "Gestionar enlaces" para quien cura (agregar, ocultar, borrar) con manejo de errores por `ApiError.code`
- [x] 6.3 Marca "Video" en grilla y tabla de la discografía y conmutador "Solo videos" en En vivo con `video=1`, combinado con el filtro personal
- [x] 6.4 Textos en `messages/{es,en}`, `pnpm run i18n:client-messages`
- [x] 6.5 Tests de componentes (bloque con y sin enlaces, orden de grupos, conmutador, accesibilidad de la marca)

## 7. Documentación

- [x] 7.1 ADR nuevo "Videos de concierto como discos y enlaces de dónde verlo, sin alojar contenido"
- [x] 7.2 `docs/01-domain/domain-model.md` (video de concierto, enlace de dónde verlo) y `business-rules.md` (marca de tres estados, proveedores cerrados, conteo sin datos personales)
- [x] 7.3 `docs/05-features/concert-videos.md` (qué es, superficies, fases 2 y 3) y entrada en el índice de features
- [x] 7.4 `docs/03-data/data-licensing.md`: enlaces salientes, no se copia contenido de terceros
- [x] 7.5 Ayuda (`messages/{es,en}/info.json`, ambos idiomas) con "Dónde verlo" y cómo sugerir un enlace (se revisa antes de publicarse), y fecha en `src/lib/info-pages.ts`; revisar que Privacidad no necesite cambios (el clic no guarda datos personales; la sugerencia es un reporte de datos, ya cubierto) y dejarlo anotado
- [x] 7.6 Script opcional `scripts/backfill-concert-videos.ts` (re-sincroniza ediciones de los discos En vivo más valorados, en lotes, por la cola) y su entrada en `docs/06-operations/catalog-scripts.md`

## 8. Verificación

- [x] 8.1 `pnpm run typecheck && pnpm run lint && pnpm test && pnpm run build`
- [x] 8.2 `pnpm run verify` sobre el árbol final
- [x] 8.3 Smoke test `scripts/smoke-test-concert-videos.ts` con `runSmoke` (fixtures con prefijo propio, `fetch` mockeado) contra la BD de scratch; documentarlo en `docs/06-operations/smoke-tests.md` y sumarlo a `ci-list.ts`
- [x] 8.4 Recorrido en el navegador contra la BD de scratch: un artista con DVDs de concierto (marca, "Solo videos"), la página del video (bloque, clic y conteo) y la gestión como curador
- [x] 8.5 Feature map y test E2E si el flujo entra en la rúbrica de `docs/05-features/feature-map.md` — No aplica: no es un flujo crítico de la rúbrica (F1–F5); lo cubren los tests, el smoke test y el recorrido manual.
