## 1. Datos

- [x] 1.1 Confirmar el número de migración y de ADR contra `main` y las demás ramas
- [x] 1.2 Migración: `release_group.origin` y `source_url` con sus `CHECK` (probar los casos nulos) e índice de
      discos manuales; `catalog_link_dismissal`; código `added_manually` y `result_release_group_id` en `catalog_report`;
      acciones nuevas en `catalog_curation_action`; índices de las claves foráneas nuevas
- [x] 1.3 Espejo en `src/db/schema.ts` y listas en `src/lib/catalog-reports.ts`

## 2. Discos manuales (servicio y API)

- [x] 2.1 Esquemas Zod del alta y la edición, y lectura de la lista pegada como función pura con tests de propiedades
- [x] 2.2 Alta atómica (disco, crédito, edición representativa, grabaciones y pistas) con aviso de título repetido
- [x] 2.3 Edición que conserva las grabaciones por título, borrado sin contenido y ocultar o mostrar
- [x] 2.4 Guarda en `getAlbumDetail`: sin MBID no se llama a MusicBrainz
- [x] 2.5 Rutas `/api/curation/releases` con `readJsonBody`, permiso y auditoría; códigos de error
- [x] 2.6 Tests del servicio y las rutas

## 3. Vinculación con MusicBrainz

- [x] 3.1 Consulta de coincidencias por lote y descarte
- [x] 3.2 Emparejamiento de canciones como función pura con tests
- [x] 3.3 Vista previa sin escrituras: artista, parejas, sin pareja y conflictos
- [x] 3.4 Vincular en una transacción corta (ADR 0063), con la ficha duplicada vacía y el `409` si tiene contenido
- [x] 3.5 `refreshAlbumFromSource`: quitar las ediciones sin MBID de un disco con MBID
- [x] 3.6 Rutas y tests

## 4. Cierre de reportes

- [x] 4.1 Código `added_manually` con el disco resultante en el cierre
- [x] 4.2 El aviso enlaza al disco creado
- [x] 4.3 Tests

## 5. Interfaz

- [x] 5.1 Formulario de alta y edición bajo `/curation`, con la lista pegable, usable en móvil
- [x] 5.2 "Agregar disco a mano" en el reporte y en la discografía del artista (solo `catalog.curate`)
- [x] 5.3 Coincidencias, pegar enlace, vista previa y confirmación
- [x] 5.4 Borrar u ocultar con confirmación
- [x] 5.5 Línea de procedencia en la página del álbum
- [x] 5.6 Textos en `messages/{es,en}`, `pnpm run i18n:client-messages` y tests de componentes

## 6. Documentación y textos públicos

- [x] 6.1 ADR 0066 (el catálogo admite discos cargados a mano) y su entrada en `docs/README.md`
- [x] 6.2 `business-rules.md`, `domain-model.md`, `sql-model.md`, `contracts.md`, `errors.md` y
      `05-features/catalog-reports.md`
- [x] 6.3 `data-licensing.md`: datos cargados a mano desde fuentes externas (solo hechos, nunca imágenes)
- [x] 6.4 Ayuda y Fuentes de datos en `es` y `en`, con sus fechas en `src/lib/info-pages.ts`

## 7. Verificación

- [x] 7.1 Smoke test `scripts/smoke-test-manual-releases.ts` (restricciones, alta, edición con valoraciones, borrar y
      ocultar, sincronización que no lo toca, vinculación con MusicBrainz simulado); en `ci-list.ts` y `smoke-tests.md`
- [x] 7.2 Smoke tests de catálogo relacionados contra una BD de scratch
- [x] 7.3 `pnpm run verify -- --full` sobre el árbol final
- [x] 7.4 Recorrido en el navegador: agregar desde un reporte, visitar y valorar, editar, vincular y ver el aviso, en
      móvil y escritorio
