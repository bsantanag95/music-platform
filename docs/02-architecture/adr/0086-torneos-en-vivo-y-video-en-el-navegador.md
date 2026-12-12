# ADR 0086 — Torneos en vivo por rondas, y el video corto grabado en el navegador

## Estado

Aceptado (2026-12-12, `add-tournaments-phase6`).

## Contexto

- La fase 6 de `docs/05-features/tournaments.md` (§5.3, §8, §12) suma el **modo en vivo** (cada ronda se abre para todos a la vez y los más
  votados avanzan) y un **video corto** vertical para TikTok.
- Los cuadros personales (ADR 0082, 0083) suman jugadas sin fecha; las ligas (ADR 0085) ya abren duelos con ventana y los cierran al leer.
- No hay programador de tareas ni conexiones abiertas (WebSocket, SSE), y la imagen de compartir se genera en el servidor con Satori. Crear
  video en el servidor exigiría FFmpeg o un servicio externo, con CPU sostenida y almacenamiento.

## Decisión

1. **Tablas propias** (`live_tournament`, `live_entry`, `live_match`, migración `0117`) y `duel.kind = 'live'`. No se reutiliza `tournament`:
   aquel es la estructura compartida de cuadros personales, sin calendario ni dueño. Cada cruce es un duelo con ventana, así que hereda
   página, votos, comentarios, imagen y el trigger `trg_duel_vote_window`, que ahora vale para todo duelo que no sea directo.
2. **Calendario fijo y cierre perezoso.** La ronda `k` abre en `inicio + (k − 1) · duración` y cierra una duración después (1 hora, 1 día o 3
   días, una sola para el torneo). Quien lee el torneo o uno de sus duelos cierra las rondas vencidas en orden, con el torneo bloqueado
   (`FOR UPDATE`): congela votos, ganador y criterio, y crea los cruces de la siguiente. Si nadie entra durante una ronda, al volver su
   ventana ya puede estar vencida: se cierra sin votos, por los desempates.
   - Descartado: mover la ventana al momento de la lectura. El torneo no terminaría en la fecha anunciada.
3. **Desempate**: votos del cruce → votos del enfrentamiento directo del par → nota media de la casa (solo si ambos tienen) → mejor siembra.
   El criterio queda en `decided_by` y se muestra.
4. **Quién crea (T8)**: el permiso `editorial.author`, sin tope, o una cuenta con al menos 30 días y un torneo sin terminar a la vez
   (bloqueo consultivo por cuenta; uno programado también cuenta). Empieza ya o dentro de los próximos 14 días. No se edita después.
5. **Sin conexión abierta**: la página se refresca cada 30 s con la pestaña visible y al llegar la hora de apertura o cierre.
   - Descartado: WebSocket o SSE. Mantendría una conexión por persona en cada instancia para un dato que cambia cada hora o cada día.
6. **Reparto** como en cualquier duelo: con la ronda abierta solo lo ve quien votó; cerrada, todos, con los votos congelados.
7. **Señal de voto inflado** solo para `moderation.review_content`: un lado con 10 votos o más, la mitad o más de cuentas con menos de 7 días
   al votar. Es informativa: no descuenta votos ni bloquea.
8. **El video se graba en el navegador**: el servidor arma un guion de textos (`video`, dentro de los datos de compartir, con la misma
   visibilidad que la imagen) y el navegador lo dibuja en un canvas de 1080×1920 y lo graba con `captureStream` y `MediaRecorder`, en MP4 si
   puede y si no en WebM. Sin dependencias, sin costo de servidor y sin subir nada. Solo texto, como la Lámina del cuadro (T11).
   - Se graba en tiempo real (unos 10 s) y con la pestaña visible: oculta o tapada por otra ventana, el navegador
     frena los fotogramas (hasta uno por segundo, aun diciéndose visible) y se cancela con un aviso.
   - Si el navegador no graba video, la opción no aparece.
   - Descartado: FFmpeg en el servidor (cola, CPU y almacenamiento), FFmpeg en WebAssembly (unos 30 MB de descarga) y WebCodecs con un
     empaquetador de MP4 (dependencia nueva).
9. El video se ofrece **solo con campeón**, en un cuadro propio o público y en un torneo en vivo terminado. La CSP admite `blob:` en
   `media-src`, para la vista previa.

## Consecuencias

- Borrar una cuenta no cambia los cruces cerrados (votos congelados); sus votos en la ronda abierta desaparecen. El torneo queda sin dueño.
- Un torneo de 64 crea a lo sumo 32 duelos por transacción: menos que una liga.
- Un navegador que solo graba WebM deja un archivo que algunas redes no aceptan; la hoja lo avisa.
- Quedan fuera: avisos de ronda, grupos en vivo, editar o cancelar un torneo, el palmarés en vivo en la ficha del catálogo y audio en el video.
