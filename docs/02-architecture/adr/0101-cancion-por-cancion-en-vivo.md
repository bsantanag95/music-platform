# ADR 0101 — «Canción por canción» en vivo es un formato del torneo en vivo

## Estado

Aceptado (2026-12-28). Amplía los ADR 0086 (torneos en vivo) y 0099 (el formato); no cambia ninguna de sus reglas.

## Contexto

«Canción por canción» se jugaba a solas y la comunidad se sumaba aparte. En vivo, todos votan los mismos cruces a la vez y el resultado se sabe en el mismo
momento. El modo en vivo era solo de eliminación: rondas, siembra y alguien que siempre avanza.

## Decisión

- **`live_tournament.format`** (`knockout` o `versus`), con los dos lados en `live_side`. Hereda dueño, calendario, moderación, comentarios, listas y el tope de
  uno en curso. Un `tournament` con ventana se descartó: guarda partidas personales, y aquí hay votos por cruce.
- **Una sola ronda, con todos los cruces abiertos a la vez.** No dependen entre sí, así que soltarlos por tandas solo obligaría a volver. `round_length` es la
  duración total.
- **Un cruce empatado no es de nadie.** Se cierra sin ganador (`decided_by = 'tie'`): nadie tiene que avanzar, así que no hay desempate que inventar. El
  duelo lo decide la misma regla que la comunidad de la fase 1 (`versusCommunity`): cruces, después total de votos, y si no, empate.
- **El marcador no sale del servidor antes del cierre.** `LivePage.versus.result` es nulo con el duelo abierto, y la página dice que se revela al cierre. El reparto de
  un cruce se ve al votarlo, como en cualquier duelo.
- **Se arma en el alta que ya existe** (`/versus/new`), que pregunta cómo se juega. `POST /api/live` lo crea con `versus`.

## Consecuencias

- «La final» ya no existe en todo torneo en vivo. Quién ganó se lee de `liveResults` (`src/services/live/results.ts`), que sirve para los dos formatos.
- `LiveCalendar.participants` es nulo en un duelo: quien nombra la ronda tiene que mirar el formato.
- Que solo un duelo cierre cruces con `tie` lo garantiza el cierre, no la base: `live_match` no sabe el formato de su torneo.
- Quien ya votó todo puede deducir quién va ganando por los repartos. Se acepta: para entonces ya eligió.
- Un disco o un artista con un duelo en vivo no se puede borrar (`RESTRICT`).
- Quedan fuera: torneos oficiales del formato, video, avisos de cierre y editar o cancelar un torneo en vivo.
