# Sonido y escena en la página de género, la huella y los selectores

## Why

Las familias de géneros ya tienen eje (Fase 1) y Explorar las muestra en dos bloques (Fase 2), pero el resto del sitio las sigue mezclando.
La página de k-pop lista «Familias: Pop, Electrónica, Hip hop, R&B, K-pop y Corea» como si fueran lo mismo; la de Pop no dice en qué escenas
suena; los filtros ponen Jazz al lado de Latina, y la huella de quien solo valora k-pop muestra cinco barras iguales.

## What Changes

- **Página de género**: «Familias» se separa en «Suena a», «Escena» y «Otras formas». Un género sin escena propia muestra además «Escenas donde
  suena» (Pop → K-pop y Corea, Latina…).
- **Huella de gusto**: la cresta de géneros queda para sonidos y otras formas, y las escenas pasan a una cresta propia. Un género de escena suma
  solo a su primer sonido, así que un disco de k-pop cuenta en Pop y en K-pop y Corea.
- **Selectores**: «Otras familias» de Explorar y el filtro de `/caminos` agrupan por sonido, escena y otras formas; los filtros de Torneos y de
  «Los más coronados» ponen las escenas en su propia fila.
- **API**: `GET /api/users/[username]/fingerprint` suma `scenes`; las escenas dejan de venir en `genres`.

## Fuera de alcance

- Las claves de URL (`?familia=`, `?family=`, `?genre=`) y las reglas de a qué familia pertenece un disco, un torneo o un artista.
- Las migas: siguen usando la primera familia, que es el sonido si lo tiene.
- Los géneros de los datos y sus familias.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `genre-pages`: familias separadas por eje y escenas donde suena.
- `taste-fingerprint`: cresta de escenas aparte y un solo sonido por género de escena.
- `album-discovery`, `camino-discovery`, `play-hub`: selectores agrupados por eje.

## Impact

- `GenreHeader`, `stats.ts`, `TasteFingerprint`, `FilteredAlbumList`, `/caminos`, `TournamentsList`, `MostCrowned`, compartir la huella.
- `messages/{es,en}`, `docs/04-api/contracts.md`, `docs/01-domain/business-rules.md` y `docs/05-features/*`.
- Sin migración ni dependencias nuevas.
