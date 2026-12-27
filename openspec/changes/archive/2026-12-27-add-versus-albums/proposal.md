## Why

Hoy se pueden enfrentar dos discos, pero se vota el disco entero. La pregunta que se discute es otra: canción por canción, ¿cuál gana? Un duelo
como Man's Best Friend contra Short n' Sweet necesita varios cruces y un marcador, y ningún formato de Torneos tiene dos lados con marcador.

## What Changes

- Formato nuevo, **«Canción por canción»**: dos discos se enfrentan en varios cruces de canciones y gana el que se lleva más. De 3 a 20 cruces.
- **Alta con control del creador:** qué canciones compiten, cuántos cruces, y cómo se arman (por orden del disco, por fuerza o al azar), con
  intercambio a mano. Interludios y pistas de menos de 90 segundos se proponen fuera y vuelven con un toque.
- **Pantalla de juego «Terreno»** (mockup C): cada lado es un campo de color de su carátula, y crece al ganar un cruce.
- **Empate:** una pregunta final, «¿Con cuál te quedas?». El marcador sigue siendo un empate.
- **«No conozco alguna»** salta el cruce: no suma a nadie ni cuenta como voto.
- **Resultado y comunidad en «Dos listas»** (mockup B): todos los cruces con quién ganó cada uno y, en la comunidad, el reparto de votos.
- Desde la ficha de un disco, «Enfrentar con…» pregunta si se vota el disco entero o canción por canción.
- Juego sin cuenta, «Arma la tuya», audiencia, moderación, «Escuchar» e imagen para compartir, como los cuadros.

Fuera de este cambio: artistas, por canciones o por discos (fase 2); en vivo con «Dos listas» (fase 3); torneos oficiales del formato y video.

## Capabilities

### New Capabilities

- `versus-duels`: alta, cruces, reglas, juego, resultado, comunidad e imagen de «Canción por canción».

### Modified Capabilities

- `tournaments`: el torneo admite el formato nuevo, que no tiene cuadro de la comunidad.
- `play-hub`: vista y pestaña propias, y opción en «Crear».

## Impact

- Migración nueva: tabla `tournament_side`, `tournament.format = 'versus'`, `lamina_format` `v3`…`v20` y `user_list.tie_side`. Aditiva.
- `src/lib/brackets/`: cuarto `BracketLayout` y módulo nuevo `versus.ts`. `src/services/laminas/brackets.ts` y `src/services/tournaments/*`.
- UI: `/versus/new`, `/tournaments/versus`, pantalla de juego y resultado; las páginas del cuadro y del torneo eligen qué dibujar por formato.
- API: `layout: "versus"` en `POST /api/me/cards`, respuesta del empate y canciones de un disco en `POST /api/me/game-entrants`.
- ADR nuevo, `tournaments.md`, `business-rules.md`, `sql-model.md`, `contracts.md`, `feature-map.md` y Ayuda en es y en.
