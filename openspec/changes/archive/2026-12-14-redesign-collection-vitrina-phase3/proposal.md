## Why

La Vitrina muestra bien trece copias, pero con doscientas hay que bajar muchas pantallas: cada objeto ocupa unos 200 px de
ancho. Quien tiene una colección grande la guarda de canto, por formato y por artista, y así la recorre. Hoy la página no
ofrece esa forma de verla.

Además, las otras dos vistas se pisan: Lista detallada e Índice muestran los mismos datos con distinto aire, y elegir entre
ellas no responde a ninguna necesidad clara.

Es la **Fase 3 de 3** de la dirección B + Lomos elegida el 2026-12-14 (`mockups/me-collection-2026-12/b-vitrina.html?v=l`;
plan general en el `design.md` de la Fase 1). Con ella se cierra el rediseño.

## What Changes

- **Vista Lomos**: las copias de canto, en una repisa por formato, ordenadas por artista, año y título, como en casa. El alto
  y el grosor dependen del formato. Tocar un lomo abre la ficha que ya existe.
- **Color del lomo**: sale de la carátula del álbum. Se calcula una vez, en segundo plano, y se guarda. Sin carátula, o
  mientras no esté calculado, el lomo es neutro.
- **Una sola Lista**: reemplaza a Lista detallada e Índice con una tabla que reúne miniatura, álbum, artista, formato,
  edición, nota, fecha y acciones. Las vistas quedan en tres: **Vitrina** para mirar, **Lomos** para recorrer, **Lista** para
  revisar y gestionar. Quien tenía guardada una de las dos vistas retiradas pasa a Lista.
- **Menú `⋯` en la ficha de la copia**, en todas las vistas: en un lomo no cabe, y así audiencia y "Quitar" quedan a un paso.
- **Orden por artista**: dentro de un mismo artista, las copias van por año y título en vez de por fecha de alta. Vale para
  todas las vistas y para la colección ajena.
- La colección ajena gana Lomos y Lista en modo lectura, como ya tiene Vitrina.

Con una migración (dos columnas en `release_group`) y un script para los álbumes que ya están en colecciones. Sin endpoints
nuevos; la respuesta suma un campo opcional.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `physical-collection`: modos de visualización, vista Lomos, color del lomo, orden por artista, menú en la ficha.
- `collection-wishlist`: cómo se ve lo buscado en Lomos y en Lista.

## Impact

- **Datos**: migración nueva en `release_group` (`cover_color`, `cover_color_source`), `src/db/schema.ts`,
  `docs/03-data/sql-model.md`.
- **Servicios**: cálculo del color, programación en segundo plano, retiro de carátulas (`cover-mirror.ts`), orden y
  serialización en `src/services/collection/collection.ts`; script `scripts/backfill-cover-color.ts`.
- **API**: `album.coverColor` opcional en las entradas de colección.
- **Componentes** (`src/components/collection/`): nuevos `SpineShelf` y `EntriesList`; se retiran `EntriesDetailed` y
  `EntriesIndex`; cambian `CollectionShelf`, `CollectionToolbar`, `CollectionModeSwitcher`, `CollectionCopySheet`,
  `WantedShelf` y el vocabulario de modos.
- **Textos**: `messages/{es,en}/collection.json`, `src/i18n/client-messages.json`.
- **Docs**: `physical-collection.md`, `contracts.md`, `data-licensing.md`, `smoke-tests.md`, `DESIGN.md`.
