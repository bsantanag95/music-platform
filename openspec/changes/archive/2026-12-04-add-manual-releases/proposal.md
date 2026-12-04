## Why

La Fase 1 (`add-catalog-data-reports`) resuelve un reporte desde la fuente, pero hay discos que no están en MusicBrainz
y que no se pueden o no se quieren subir allí (el caso que originó el trabajo: *3:33* de Debi Nova). Hoy esos reportes
quedan "en espera" sin salida. Esta es la **Fase 2**: quien cura el catálogo puede cargar el disco a mano, y vincularlo
después con MusicBrainz sin perder lo que las personas hicieron sobre él.

## Goals

- Quien cura el catálogo agrega a mano un disco de un artista existente, con su lista de canciones, y puede corregirlo,
  ocultarlo o borrarlo.
- El disco funciona como cualquier otro: discografía, página de álbum y de canción, búsqueda, valoraciones, diario,
  listas y colección.
- Las sincronizaciones con MusicBrainz no lo tocan ni lo ocultan.
- Cuando MusicBrainz lo tenga, se vincula conservando la misma ficha y las valoraciones.
- Un reporte "Falta un disco" se puede resolver creando el disco, y quien reportó llega a él desde el aviso.

## Non-Goals

- Que una persona sin permiso cargue o edite discos (siguen reportando).
- Artistas que no están en MusicBrainz, ni ediciones adicionales de un disco manual.
- Carátulas: el disco manual se muestra sin imagen (ver `design.md`).
- Créditos de personal, autoría, sellos, formatos y artistas invitados por canción en un disco manual.
- Corregir a mano datos de un disco que viene de MusicBrainz (Fase 4) y fotos de artista (Fase 3).
- Unir dos fichas que **ambas** tienen contenido de personas.
- Copiar datos automáticamente desde Discogs u otra fuente: el servidor no visita el enlace.

## What Changes

- En `/curation`: **"Agregar disco a mano"** desde un reporte "Falta un disco" (con sus datos ya puestos) y desde la
  página del artista, para quien tiene `catalog.curate`.
- Formulario con título, tipo, fecha (año, mes o día), enlace de fuente obligatorio y lista de canciones (se puede pegar,
  una por línea, con duración opcional). Avisa si el artista ya tiene un disco con un título parecido.
- Editar un disco manual; **borrarlo** si nadie hizo nada con él, u **ocultarlo** de la discografía si tiene contenido.
- La página de un disco manual dice que lo agregó el equipo del catálogo y enlaza la fuente.
- **Vincular con MusicBrainz**: la cola avisa de posibles coincidencias; quien cura confirma una o pega el enlace, ve qué
  canciones se emparejan y confirma. La ficha conserva su dirección, valoraciones y listas, y pasa a actualizarse desde
  la fuente.
- Resolver un reporte con el código nuevo **`added_manually`**; el aviso enlaza al disco creado.
- Ayuda, Fuentes de datos y documentación dejan de decir que el catálogo no se edita a mano.

## Capabilities

### New Capabilities

- `manual-releases`: alta, edición, ocultado y borrado de discos cargados a mano, cómo se muestran y qué los protege de
  las sincronizaciones.
- `manual-release-linking`: coincidencias, vista previa y vinculación de un disco manual con MusicBrainz.

### Modified Capabilities

- `catalog-report-review`: un reporte puede resolverse como "agregado a mano", con el disco resultante.

## Impact

- **Base de datos:** una migración nueva: origen y fuente en `release_group`; descartes de coincidencias; código
  de resolución y disco resultante en `catalog_report`; acciones nuevas en `catalog_curation_action`.
- **Servicios:** `src/services/catalog-reports/` y `src/services/catalog/` (discos manuales y vinculación); ajuste en
  `refresh-from-source.ts` y una guarda en `album-detail.ts`.
- **API:** rutas nuevas bajo `/api/curation/releases`.
- **UI:** formulario y vista previa bajo `/curation`, acción en la página de artista, línea de procedencia en la de álbum.
- **Documentación:** ADR 0066, `business-rules.md`, `domain-model.md`, `sql-model.md`, `data-licensing.md`,
  `contracts.md`, `errors.md`, `05-features/catalog-reports.md`, `info.json` y `src/lib/info-pages.ts`.
- **Dependencias:** ninguna nueva.
