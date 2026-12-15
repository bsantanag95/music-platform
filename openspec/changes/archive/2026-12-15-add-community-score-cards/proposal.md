## Why

El formato estrellas/1–100 de la nota de la comunidad ya existe en la discografía del artista y en las canciones de un
álbum (`add-community-score-toggle`). Faltan las tarjetas de álbum donde la comunidad se muestra como cifra: el riel
«Mejor valorados» (Explorar, Inicio) y los resultados de búsqueda de álbumes.

## What Changes

- **«Mejor valorados»** (Explorar y las dos variantes de Inicio): la cifra sobre la carátula pasa de `★ 4,3` a la
  nota 1–100 con el selector Estrellas / 1–100 en el encabezado del riel.
- **Resultados de búsqueda de álbumes** (respuesta destacada, lista y tabla de la búsqueda avanzada): la media de la
  comunidad sigue el mismo formato, con el selector sobre los resultados.
- Mismo formato compartido y recordado (`community-rating-format`); por defecto estrellas. La nota solo existe con 5
  valoraciones, como la media.
- El resultado de la búsqueda de álbumes gana `community.score` (contrato de la API).

## Capabilities

### Modified Capabilities
- `community-rating-format`: añade las tarjetas de álbum y los resultados de búsqueda.

## Impact

- `album-community(-shared).ts`: `getAlbumsCommunity` y `summarizeRatingsByAlbum` (movido desde la discografía);
  `search/activity.ts` delega en él; esquema de búsqueda con `community.score`.
- `AlbumRail`, `AlbumCard` (la cifra pasa a ser nodo), `AlbumAnswer`, `AlbumResults`, `ResultsTable`, Explorar y las
  portadas de Inicio. Sin migración ni cookie nueva (misma clave de `localStorage`).
