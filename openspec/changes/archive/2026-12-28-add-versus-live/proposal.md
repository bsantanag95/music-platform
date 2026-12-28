## Why

«Canción por canción» se juega a solas: cada quien arma su resultado y la comunidad se suma aparte. La idea original pedía también jugarlo en vivo: que
todos voten los mismos cruces a la vez y el marcador se sepa en el mismo momento. Es la fase 3 de `add-versus-albums`.

## What Changes

- **Duelo en vivo.** Un torneo en vivo puede ser también un «Canción por canción» (dos discos, dos artistas por canciones o dos artistas por discos).
  Todos sus cruces se votan a la vez, durante 1 hora, 1 día o 3 días.
- **Página con «Dos listas»** (propuesta B del mockup): un cruce por fila, se toca la canción que gana. El reparto de un cruce se ve al votarlo y el
  marcador se revela al cierre. Una barra dice cuántos faltan y lleva al siguiente sin votar.
- **Resultado.** Cada cruce suma para el lado con más votos; uno empatado, para nadie. Con empate en cruces decide el total de votos y, si también
  igualan, el duelo termina empatado.
- **Alta.** El formulario de «Canción por canción» pregunta cómo se juega: a tu ritmo o en vivo. En vivo pide cuánto dura y cuándo empieza, y rige
  quién puede crear torneos en vivo.
- Aparece donde aparecen los torneos en vivo (Torneos, Mis juegos, perfil, actividad, Inicio), nombrado como lo que es y con sus dos lados.

Fuera de este cambio: torneos oficiales del formato, video, avisos de cierre y editar o cancelar un torneo en vivo.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `live-tournaments`: un torneo en vivo puede ser de eliminación o canción por canción, con su propio cierre.
- `live-tournament-page`: la página y la imagen de un duelo en vivo.
- `versus-duels`: elegir en el alta si se juega a solas o en vivo.

## Impact

- Migración `0133`: `live_tournament.format`, tabla `live_side`, tamaño según el formato y cruce cerrado sin ganador. Aditiva.
- `src/lib/live/`, `src/services/live/`, `src/services/tournaments/{versus,listing}.ts`, `src/services/play/`, `src/services/share/targets/live.ts`.
- API: `POST /api/live` acepta `versus`. Sin rutas nuevas.
- `business-rules.md`, `tournaments.md`, `contracts.md`, `sql-model.md`, `feature-map.md`, `sharing.md`, ADR 0101, Ayuda en es y en.
