## Context

Un torneo en vivo (ADR 0086) es una eliminación directa: cada cruce es un duelo con ventana y el cierre es perezoso, al leer. «Canción por canción»
(ADR 0099 y 0100) guarda sus participantes intercalados (A1, B1, A2, B2…) y sus dos lados aparte. El diseño de la página lo eligió la persona dueña del
producto: «Dos listas» (`mockups/versus-2026-12/`).

## Goals / Non-Goals

**Goals:** el mismo duelo, votado por todos a la vez; reutilizar votos, ventana, cierre perezoso, moderación, comentarios y límites del modo en vivo.

**Non-Goals:** oficiales, video, notificaciones, abrir los cruces por tandas, convertir una partida a solas en un duelo en vivo.

## Decisions

### D1. Un formato del torneo en vivo, no una tabla nueva
`live_tournament.format` es `knockout` (por defecto) o `versus`. Hereda dueño, calendario, moderación, listados, actividad, enlaces «Escuchar» y el límite
de uno en curso. Alternativa: un `tournament` con ventana. Se descarta: ese modelo guarda partidas personales, y aquí hay votos públicos por cruce.

### D2. Una sola ronda con todos los cruces abiertos
El duelo tiene una ronda y `round_length` es su duración total. Los cruces no dependen entre sí, así que esperar no aporta y quien llega puede votar todo
de una vez. Alternativa: soltar un cruce por hora. Se descarta: obliga a volver 20 veces.

### D3. Los participantes conservan el orden de siempre
`live_entry.position` guarda A1, B1, A2, B2…; el cruce `i` son las posiciones `2i` y `2i+1`. `live_side` guarda los dos lados, como `tournament_side`. El
duelo de cada cruce ordena su par de forma canónica (ADR 0082): el lado del duelo no dice a quién pertenece, y se traduce por la referencia.

### D4. Un cruce empatado no es de nadie
En eliminación alguien tiene que avanzar; aquí no. El cruce se congela con `decided_by = 'tie'` y sin ganador, y el `CHECK` lo permite solo con votos
iguales. Un `live_match` no sabe su formato, así que la regla «solo en un duelo» vive en el cierre. El ganador del duelo sale de `versusCommunity`,
la misma regla que la comunidad de la fase 1: cruces, total de votos y, si igualan, empate. No se guarda: se calcula de los votos congelados.

### D5. El marcador se revela al cierre
Con el duelo abierto la página no recibe el marcador: ni el servidor lo manda. El reparto de un cruce llega solo si quien mira ya lo votó, igual que en
eliminación. Con todo votado se podría deducir quién va ganando; se acepta, porque ya no influye en su voto.

### D6. El alta es la de «Canción por canción»
`/versus/new?live=1` abre el mismo formulario con «En vivo» elegido, y el control «Cómo se juega» cambia de uno a otro sin perder los cruces. Con «En vivo»
se piden duración e inicio. Si la cuenta no puede crear torneos en vivo, la opción se ve y dice por qué. `/live/new` enlaza a esta alta. Alternativa: otro
formulario en `/live/new`. Se descarta: duplicaría la elección de canciones y el armado.

### D7. `POST /api/live` con `versus`
El cuerpo suma `versus: { mode, sides: { a, b } }`, opcional. Con él, `entityType` debe ser el del modo y `entries` pasa por las mismas comprobaciones que el
alta a solas (`requireVersusEntries`). Sin él, todo sigue igual.

### D8. La página
`/live/<id>` elige el cuerpo por formato. En un duelo: marcador tapado, filas para votar, y al cierre el marcador, quién ganó y en cuántos cruces
coincidiste. Votar usa el mismo servicio que los demás cruces. La barra inferior (faltan N, siguiente sin votar) queda fija solo mientras se puede votar.

### D9. Imagen
Reutiliza la de «Canción por canción»: lados y pregunta mientras se vota (sin marcador), y marcador con las canciones ganadas por más diferencia al cierre. Sin video.

## Risks / Trade-offs

- [Se dedujeran resultados por el orden o el peso de las filas] → el servidor manda `percent: null` en lo no votado y ningún marcador antes del cierre.
- [Código que supone una final] → todo lo que calculaba el campeón con «la última ronda» filtra por formato; el smoke test cubre listado, Mis juegos y duelo.
- [Un duelo con pocos votos termina empatado a 0] → se dice «Terminó en empate», sin inventar ganador.

## Migration Plan

`0133` es aditiva: columna con valor por defecto, tabla nueva y dos `CHECK` más amplios. Se aplica antes de desplegar. Volver atrás exige no tener duelos en vivo.
