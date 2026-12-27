## Why

«Canción por canción» enfrenta dos discos. La misma pregunta se hace con artistas: ¿quién gana, canción contra canción? ¿Y cuál tiene la mejor
discografía, disco contra disco? Hoy entre dos artistas solo se puede votar el artista entero. Es la fase 2 de `add-versus-albums`.

## What Changes

- **Artistas, canción por canción.** Se propone un punto de partida (las canciones mejor valoradas de cada uno) y quien crea agrega otras abriendo los
  discos de cada artista. Se cruzan por fuerza, al azar o a mano.
- **Artistas, disco por disco.** Los discos principales de cada uno, tomados enteros: por orden de salida, por fuerza, al azar o a mano.
- El alta `/versus/new` pregunta primero qué se enfrenta. «Enfrentar con…» entre dos artistas ofrece las tres formas de votar.
- Juego, resultado, comunidad, desempate, juego sin cuenta, listas, actividad, ficha del artista e imagen: los mismos del formato.
- Lo que está acreditado a los dos artistas no compite.

Fuera de este cambio: en vivo con «Dos listas» (fase 3), torneos oficiales del formato y video.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `versus-duels`: los lados pueden ser artistas y competir por canciones o por discos.

## Impact

- Migración nueva: `tournament_side` acepta artistas y `tournament` en `versus` acepta discos como participantes. Aditiva.
- `src/services/tournaments/versus.ts`, `src/services/laminas/`, `src/services/games/entrants.ts`, listados, ficha del artista, actividad e imagen.
- API: `mode` en el alta y en el detalle; `POST /api/me/game-entrants` con la propuesta de un artista; `GET /api/me/game-sources/versus?mode=`.
- `business-rules.md`, `tournaments.md`, `contracts.md`, `sql-model.md`, `feature-map.md`, ADR nuevo, Ayuda en es y en.
