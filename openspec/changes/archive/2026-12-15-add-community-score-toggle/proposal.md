## Why

La nota de la comunidad en 1–100 ya está en la cabecera de álbumes y canciones, pero no en los listados donde se
compara: las pistas de un álbum no muestran la valoración de la comunidad y la tabla de discografía del artista solo
la da en estrellas. Con tier lists y torneos, quien compara discos o pistas necesita poder verla en 1–100.

## What Changes

- **Listado de canciones del álbum**: una opción marcable, apagada por defecto, «Nota de la comunidad». Al marcarla
  cada pista muestra la nota de la comunidad (con al menos 5 valoraciones; si no, un «–» atenuado) en estrellas o en
  1–100 a elección, como los selectores de vista de la discografía del artista.
- **Discografía del artista**: la columna «Media» (y la media de las tarjetas de la grilla) pasa a mostrarse en
  estrellas o en 1–100 con un selector, **sin añadir columna**. Por defecto, estrellas.
- El formato elegido (estrellas o 1–100) se comparte entre ambos listados y se recuerda en el navegador; el
  interruptor del listado de canciones también.

## Capabilities

### New Capabilities
- `community-rating-format`: formato estrellas/1–100 de la nota de la comunidad en el listado de canciones y en la
  discografía del artista.

### Modified Capabilities
(ninguna: las specs de la discografía no fijan el formato de la media)

## Impact

- `album-community(-shared).ts`: `getTrackCommunityRatings`; `artist-discography-view.ts`: `community.score`.
- `TrackList.tsx`, `ArtistDiscography.tsx`, componente `CommunityScoreBadge` (tamaño pequeño), hook de preferencia.
- Mensajes es/en, `client-messages.json`, docs y Ayuda. Sin migración.
