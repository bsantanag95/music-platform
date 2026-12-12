## Context

Las ligas (ADR 0085) ya resolvieron "un partido es un duelo con ventana" y el cierre perezoso. El cuadro (ADR 0082) ya tiene siembra, rondas y
vista. El modo en vivo junta las dos cosas; la diferencia es que los cruces de una ronda no se conocen hasta cerrar la anterior.

## Decisions

- **D1. Tablas propias** `live_tournament`, `live_entry`, `live_match` y `duel.kind = 'live'`. No se reutiliza `tournament`: ese agrega cuadros
  personales, sin dueño ni calendario.
- **D2. Calendario fijo, cruces perezosos.** La ronda `k` abre en `inicio + (k−1)·duración` y cierra en `inicio + k·duración`. Al crear se
  insertan los cruces de la ronda 1; al cerrar una ronda, los de la siguiente. Sin programador: cierra quien lee (página, duelo, estante). Si
  nadie mira durante dos rondas, la lectura siguiente las cierra en orden; esos cruces no pudieron recibir votos porque votar exige leerlos.
- **D3. Desempate** (no hay empates en eliminación): votos; si igualan (también 0–0), los votos del enfrentamiento directo del par; si igualan o
  no existe, la nota media de la casa; si igualan o falta, la mejor siembra. Se guarda en `decided_by`.
- **D4. Permiso (T8)**: `editorial.author`, sin tope; o cuenta con 30 días o más, con uno en curso (bloqueo consultivo por dueño). Programado
  cuenta como en curso.
- **D5. "En vivo" sin sockets**: la página se refresca cada 30 s con la pestaña visible y al llegar la hora de cierre. WebSocket o SSE exigirían
  conexiones largas y coordinación entre instancias (ADR 0067, 0069) para un dato que cambia cada tanto.
- **D6. Reparto oculto hasta votar**, como todo duelo. Cerrado, lo ve todo el mundo con votos congelados.
- **D7. Señal de voto inflado** calculada al leer, solo con permiso `moderation.review_content`: un lado con al menos 10 votos y la mitad o más de
  cuentas con menos de 7 días al votar. No descarta votos: hacerlo en silencio sería una regla oculta.
- **D8. Video en el navegador**: canvas 1080×1920 grabado con `MediaRecorder` (MP4 si el navegador sabe; si no, WebM). El guion (títulos, rondas,
  nombres) lo arma el servidor dentro de los datos de la hoja, con la misma visibilidad que la imagen. Descartado: `ffmpeg` en el servidor
  (binario, CPU y almacenamiento por pedido) y WebCodecs con un empaquetador (dependencia nueva). Solo texto, como la Lámina del cuadro (T11).
- **D9.** El video se ofrece solo con campeón: un cuadro a medias no tiene final.

## Risks

- `MediaRecorder` graba en tiempo real: unos 10 s con la pestaña visible. Si se oculta, se cancela con aviso.
- Firefox y navegadores viejos entregan WebM; algunas redes no lo aceptan. La hoja dice el formato obtenido.
