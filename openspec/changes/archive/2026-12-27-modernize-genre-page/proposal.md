# Página de género: retratos y subgéneros al frente

## Why

La página de género recomienda mal y esconde lo más útil para seguir explorando. Sin valoraciones, a Pink Floyd le sugiere «The Endless River»; los
subgéneros son una lista lateral que en el teléfono aparece después de 3.200 px; y el punk no nombra al post-punk, porque las influencias se muestran
en un solo sentido. La auditoría y los bocetos están en `mockups/genre-page-2026-12/`; se eligió el A, con los subgéneros reforzados y en su propia
pestaña.

## Goals

- Que un género se reconozca por sus artistas, como en Explorar.
- Que se pueda recorrer el árbol entero: del rock al slowcore, y del punk al post-punk.
- Que ningún disco se recomiende solo por ser el más nuevo.
- Que la página funcione con pocos datos: en la base real, el punk tiene artistas pero ningún disco.

## Non-Goals

- Cambiar la taxonomía: el post-punk sigue siendo subgénero del rock, como en MusicBrainz.
- Los filtros, órdenes y listados de las pestañas Álbumes, Artistas y Listas.
- «Géneros que me mueven» en el perfil y su editor.
- Cargar artistas o discografías en la base real.

## What Changes

- **Portada**: hasta tres retratos, el nombre, la primera oración de Wikipedia, sus familias y Compartir. Se quita la línea de cifras, incluida la
  «década de auge», que contaba directos y singles.
- **Subgéneros en el Resumen**, justo después de las pestañas: cuatro con foto y los demás en una lista, cada uno con artistas y sus propios
  subgéneros. Debajo, las mezclas con otros sonidos y los géneros en que influyó.
- **Pestaña «Subgéneros»** (`?tab=subgenres`), nueva: el árbol completo a cualquier profundidad, con cifras, búsqueda y los géneros relacionados.
- **Un subgénero cuenta aunque solo tenga artistas.** Hoy cuentan solo los discos.
- **«Por dónde empezar»** reemplaza a Esenciales y Novedades: los mejor valorados; si faltan valoraciones, los premiados; si no, «Discos de estudio».
- **Disco destacado de un artista**: deja de ser el más nuevo cuando no hay valoraciones.
- **Por década** muestra una carátula por década y cuenta solo discos de estudio.
- **Los discos dicen de quién son**, también en la pestaña Álbumes.
- **«Me mueve» y «Les mueve a N personas» salen de esta página.** El género se elige desde el perfil. **BREAKING** (API interna): se retiran
  `PUT` y `DELETE /api/me/profile/genres/{slug}`, que solo usaba ese botón.

## Capabilities

### New Capabilities

- `genre-page-subgenres`: qué subgéneros se muestran y con qué artistas, la sección del Resumen, la pestaña con el árbol y los géneros relacionados en
  ambos sentidos.

### Modified Capabilities

- `genre-pages`: cinco pestañas, portada con retratos y sin «Me mueve».
- `genre-page-overview`: «Por dónde empezar», décadas con discos de estudio, artistas del Resumen y retiro de cifras, árbol lateral y rieles.
- `genre-page-catalog`: el artista en cada disco.
- `genre-page-personal`: se retiran «Me mueve» y su cifra; «Tu huella» invita a la sección nueva.
- `genre-artist-discovery`: regla del disco destacado.
- `genre-about`: el texto baja al final y su primera oración sube a la portada.

## Impact

- `src/app/[locale]/(catalog)/genre/[slug]/page.tsx`, `src/components/genres/page/*`, `src/services/genres/*` y la elección de retratos de
  `src/services/discovery/`.
- Se borran la ruta `me/profile/genres/[slug]`, su cliente, su esquema y el código `MUSIC_IDENTITY_GENRES_FULL`.
- `messages/{es,en}/catalog.json` y `errors.json`; `docs/05-features/genres.md`, `docs/04-api/contracts.md`, `errors.md` y `data-licensing.md`.
- Sin migración y sin dependencias nuevas.
