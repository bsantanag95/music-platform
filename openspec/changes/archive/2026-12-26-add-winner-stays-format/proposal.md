## Why

En redes sociales funciona un juego que Torneos no tiene: «¿Olivia Rodrigo o Sabrina Carpenter?», y quien gana se queda para enfrentar al
siguiente hasta que no queda nadie. Se juega más rápido que un cuadro, no hay que entender una siembra y cada duelo trae una sorpresa.

## What Changes

- Formato nuevo de torneo, **«El que gana sigue»**, para artistas, discos y canciones, de 4 a 64 participantes, el número que sea. Con N
  participantes son N − 1 duelos. El ganador no se mueve de su lado y el siguiente entra por el otro.
- **Orden de entrada**, igual para todos los que jueguen: al azar (nadie lo ve, tampoco quien lo crea), los fuertes al final o a mano.
- **Pantalla de juego «Torre»** (mockup B): el duelo a pantalla completa y, al lado, quién viene ganando y su racha, quiénes cayeron y
  cuántos faltan, tapados. Desde 15 participantes la torre se resume; en el teléfono es una línea sobre las fotos.
- **Racha:** los duelos ganados seguidos. El final muestra al campeón, la mejor racha y la cadena completa.
- **«No conozco a…»** deja a quien venía ganando, no cuenta como voto y no suma a su racha.
- **Página del torneo:** con quién termina la gente y las rachas más largas, sin nombres de quienes jugaron.
- Alta propia, pestaña propia en Torneos, juego sin cuenta, «Arma la tuya», enlaces «Escuchar» e imagen para compartir, como los cuadros.

Fuera de este cambio: video, modo en vivo, músicos por instrumento, torneos oficiales de este formato y una vista vertical «Para grabar»
(mockup C).

## Capabilities

### New Capabilities

- `winner-stays`: alta, orden de entrada, reglas, juego, final, resultado de la comunidad e imagen de «El que gana sigue».

### Modified Capabilities

- `tournaments`: el torneo admite el formato nuevo.
- `play-hub`: vista y pestaña propias, opción en «Crear», y fuera de «Los más coronados».

## Impact

- Migración `0129`: `lamina_format` `w4`…`w64`, `tournament.format = 'winner_stays'`, tamaños de 4 a 64, rondas de `bracket_pick` hasta 63 y
  `tournament.entry_order`. Aditiva: no cambia filas existentes.
- `src/lib/brackets/`: tercer `BracketLayout` y módulo nuevo `winner-stays.ts`. `src/services/laminas/brackets.ts` y
  `src/services/tournaments/*`: alta, elecciones, recálculo, listado y vista previa.
- UI: `/winner-stays/new`, `/tournaments/winner-stays`, pantalla de juego y final; `BracketWorkspace` y las páginas del cuadro y del torneo
  eligen qué dibujar según el formato.
- API: `layout: "winner_stays"` y `entryOrder` en `POST /api/me/cards`. Sin rutas nuevas.
- ADR nuevo, `docs/05-features/tournaments.md`, `sql-model.md`, `contracts.md`, `feature-map.md`, `business-rules.md`, Ayuda en es y en.
