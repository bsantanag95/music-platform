## Why

`GET /api/catalog/search?type=song&q=blinding%20lights` (con o sin `purpose=pick`) devolvía 12 grupos de
covers (Kurt Hugo Schneider, Halocene, Makeshift Prodigy…) y nunca a The Weeknd, mientras que
`q=the weeknd blinding lights` sí lo encontraba. Medido contra la API real (2026-12-02): la grabación
original (`1a67e215…`, 115 ediciones) **no está en la página** que devuelve MusicBrainz. El título exacto
coincide con ~560 grabaciones, todas con score 100, y MusicBrainz ordena los empates de forma
arbitraria: la página es casi toda de covers digitales de una edición. Reordenar la página en la
aplicación no basta; tampoco agrandarla (en 100 resultados aparecían 4 grabaciones menores de The
Weeknd, no la original).

## What Changes

- **Desempate por difusión en la consulta de recordings sin artista** (`mb-query.ts`): `T` pasa a
  `(T) OR ((T) AND (format:(CD OR vinyl OR cassette) OR country:(US OR GB OR JP OR DE OR FR OR XE)))`.
  Mismas coincidencias y mismo `count`, pero las grabaciones con ediciones físicas o en mercados grandes
  (las canónicas) ganan los empates. Aplica al texto libre y al título exacto; las búsquedas con artista
  no cambian.
- **Notoriedad de grupo en Canciones** (`songs.ts`): `rank.popularity` = ediciones de la grabación más
  editada del grupo (o apariciones locales si son más). Ordena dentro del mismo nivel, actividad y
  explorado, antes que lo cacheado y el orden de MusicBrainz (como ya hace Álbumes).
- Sin solicitudes nuevas a MusicBrainz ni cambios de forma en la respuesta.

## Capabilities

### Modified Capabilities

- `search-query-matching`: la notoriedad también ordena los grupos de Canciones.
- `catalog-search`: la búsqueda de recordings por título lleva el desempate por difusión.

## Impact

- `src/services/catalog/search/mb-query.ts`, `songs.ts` y sus tests.
- `docs/04-api/contracts.md` (orden de `type=song`).
- Afecta a /search (Canciones) y a los buscadores en modo de elección (bienvenida, «Añadir»).
