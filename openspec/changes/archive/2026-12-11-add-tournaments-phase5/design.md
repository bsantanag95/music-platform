## Context

Los duelos (fase 1, ADR 0082) son enfrentamientos directos, uno por par (`uq_duel_pair`), votables siempre. Los cuadros (fases 1–4) son
Láminas personales que se agregan. La liga es otra cosa: un objeto público, comunitario y con calendario.

## Goals / Non-Goals

**Goals:** liga comunitaria por jornadas con temporadas y divisiones, votada en duelos con página propia; cualquiera la crea, con límite.
**Non-Goals:** ida y vuelta, editar participantes entre temporadas, avisos y notificaciones de jornada, "Tus duelos de hoy", división en la
ficha del catálogo, modo en vivo (fase 6).

## Decisions

### D1. Tablas propias, no una Lámina

`league` (dueño, título, tipo, cadencia, plazas de ascenso, moderación), `league_season` (número, estado, inicio), `league_division`
(nivel 1–4), `league_entry` (participante por división, único por temporada) y `league_match` (división, jornada, duelo, resultado
congelado). La liga no tiene audiencia: es pública como un duelo. Si la cuenta que la creó se borra, la liga queda (dueño `NULL`) sin nuevas
temporadas.

### D2. El partido es un duelo de tipo `league`

`duel.kind` (`direct` | `league`), `opens_at` y `closes_at` (solo los de liga). `uq_duel_pair` pasa a índice único parcial sobre los directos:
un par puede tener su directo y varios de liga. Reutiliza página, votos, comentarios, compartir y "Mi voto". Los listados de duelos (Jugar,
Inicio, catálogo) siguen mostrando solo directos.
Votar, cambiar o retirar el voto solo se puede con la ventana abierta: lo comprueba el servicio (`DUEL_CLOSED`, 409) y, como respaldo, un
trigger en `duel_vote`. El reparto se ve tras votar o al cerrar.

### D3. Calendario

Por división, todos contra todos por el método del círculo (con impares, un libre por jornada): `n − 1` jornadas con `n` par y `n` con impar.
Las divisiones de una temporada comparten numeración: la jornada `k` de todas abre en `inicio + (k − 1)·cadencia` y cierra en
`inicio + k·cadencia` (las divisiones con menos jornadas terminan antes). Todos los partidos y sus duelos se crean al empezar la temporada.

### D4. Puntos (T7, decisión del producto)

Con `a` y `b` votos: si `a = b` (incluido 0–0), 1 y 1. Si no, con la parte del ganador `p = max / (a + b)`: `p ≥ 0,55` → 3 y 0; si no, 2 y 1.
Premia al que gana con autoridad. Al cerrar se guardan votos y puntos en `league_match` (CHECK de las combinaciones válidas).

### D5. Cierre perezoso

No hay programador de tareas: los partidos vencidos se cierran al leer la liga o el duelo (`UPDATE … WHERE closed_at IS NULL AND closes_at <=
now()`, idempotente) y la temporada pasa a terminada cuando no le quedan partidos abiertos.

### D6. Tabla

Puntos; después diferencia (suma de `(propios − ajenos) / total` en puntos porcentuales, 0 sin votos); después victorias; después el orden
de alta en la división. Determinista y explicable sin historial cara a cara.

### D7. Ascenso y descenso

Plazas por liga (1–3, menos de la mitad de la división más chica). Al empezar la temporada siguiente, los `k` primeros de la división `n + 1`
suben y los `k` últimos de la `n` bajan; el resto se queda. Mismos participantes. Solo el dueño la empieza, y solo con la anterior terminada.

### D8. Alta y límites

Cualquier cuenta con la actividad social permitida. Hasta 3 ligas con temporada en curso por cuenta, comprobado con un bloqueo consultivo por
dueño en la transacción del alta. Un participante no se repite en la temporada (índice único). Título 1–100.

### D9. Moderación

`league.moderation_status` como las listas; `moderation_action.league_id`. Ocultar o restaurar con el permiso `moderation.review_content`.
Oculta: la página da 404 y sus duelos muestran la miga sin título.

### D10. Imagen

Tipo `league` en compartir: la tabla de la primera división (los primeros 10) en el marco del cuadro, solo texto (T11).

## Risks / Trade-offs

- El cierre perezoso puede dejar una jornada "abierta" en la base hasta la próxima lectura; para quien mira no cambia nada, porque la ventana
  se decide por `closes_at`.
- Una liga de 20 son 190 duelos por división: se crean en una transacción al empezar la temporada (aceptable; el límite por cuenta acota el
  volumen).
