## Why

La bienvenida y el diálogo «Añadir» buscan canciones en modo de elección (`purpose=pick`), que no trae apariciones para no gastar
solicitudes a MusicBrainz. Desde `redesign-welcome-phase3`, un grupo con grabación local muestra el álbum que el catálogo ya conoce
(«de In Rainbows»), pero una canción que solo llega de MusicBrainz —la mayoría en un catálogo poco usado— sale sin contexto, y sin él
es difícil distinguir la original de un cover o un en vivo («Blinding Lights» de Ravenlight frente a la de The Weeknd).

La respuesta de la búsqueda de recordings de MusicBrainz **ya trae** las ediciones de cada grabación con su release-group: hoy se
descartan en este modo. Usarlas para un contexto de solo texto no cuesta solicitudes ni escrituras.

Además, `redesign-welcome-phase3` cambió el modo de elección (un grupo con grabación local devuelve sus apariciones conocidas) sin
reflejarlo en la spec `catalog-search`, que sigue diciendo `albums: []` en todos los grupos: este cambio la pone al día.

## What Changes

- En `purpose=pick`, un grupo resuelto desde MusicBrainz sin apariciones conocidas toma el contexto de las ediciones que ya trae la
  respuesta: el release-group en el orden de las apariciones (estudio primero; dentro de cada categoría, el año más
  antiguo).
  - Si ese release-group **ya existe en el catálogo**, el grupo lo devuelve en `albums` (con su carátula, como cualquier álbum).
  - Si no, devuelve `releaseContext: { title, year }` (solo texto): ni stubs ni escrituras.
  - Una sola consulta local, en lote y por `mbid` indexado, para todos los grupos; ninguna solicitud a MusicBrainz.
- La bienvenida muestra «de <álbum> · <año>» también con `releaseContext` (sin carátula).
- La spec `catalog-search` describe las apariciones locales y el contexto de texto del modo de elección.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `catalog-search`: el modo de elección devuelve las apariciones ya conocidas y, para los grupos resueltos desde MusicBrainz, un
  contexto de solo texto tomado de la propia búsqueda.

## Impact

`src/services/catalog/search/songs.ts` y `types.ts`; `src/lib/api/schemas.ts`; `src/components/quick-actions/use-target-search.ts`;
`src/components/onboarding/NowPlayingPicker.tsx`; tests; `docs/04-api/contracts.md` y `docs/05-features/onboarding.md`. Sin
esquema ni dependencias. Medición del tiempo de la búsqueda antes y después en `design.md`.
