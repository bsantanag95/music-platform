# ADR 0085 — Ligas comunitarias por jornadas, con partidos que son duelos

## Estado

Aceptado (2026-12-11, `add-tournaments-phase5`).

## Contexto

- La fase 5 de `docs/05-features/tournaments.md` (§3, §4, §12) suma **ligas con jornadas, temporadas, y ascenso y descenso**.
- Los cuadros (ADR 0082, 0083, 0084) son personales: cada persona juega el cuadro entero y la comunidad agrega las jugadas. Una liga de 20
  son 190 partidos: jugarla entera como Lámina no tiene sentido, y la idea de producto es que la jornada "abra" para todos a la vez.
- Los duelos (ADR 0082) ya tienen página, votos de un toque, comentarios, imagen y "Mi voto", pero son uno por par y se votan siempre.

## Decisión

1. **La liga es comunitaria y pública**, no una Lámina: cada jornada abre duelos que vota quien quiera, y el resultado de cada duelo al cerrar
   decide el partido. La crea cualquier cuenta con la actividad social permitida, hasta **3 con temporada en curso** (bloqueo consultivo por
   dueño en la transacción del alta). Tablas propias: `league`, `league_season`, `league_division`, `league_entry`, `league_match`
   (migración `0116`).
2. **Cada partido es un duelo** con `duel.kind = 'league'` y una ventana (`opens_at`, `closes_at`). Reutiliza la página, los votos, los
   comentarios y compartir. `uq_duel_pair` pasa a índice único parcial sobre los duelos directos: un par conserva su duelo directo y puede
   jugar en cualquier liga. Los listados de duelos (Jugar, Inicio, catálogo) siguen mostrando solo directos.
   - Descartado: una tabla de votos propia de la liga. Duplicaba votos, límites, comentarios e imagen del duelo sin ganar nada.
3. **Ventana de voto en dos capas**: el servicio rechaza votar, cambiar o retirar fuera de la ventana con `DUEL_CLOSED` (409) y el trigger
   `trg_duel_vote_window` (`chk_duel_vote_window`) lo respalda en la base para el alta y el cambio. El borrado no se vigila en la base:
   borrar una cuenta borra sus votos en cascada, y el resultado ya quedó congelado.
4. **Puntos (decisión T7 del producto)**: con 55 % o más, el ganador suma 3 y el perdedor 0; con más de 50 % y menos de 55 %, 2 y 1; con
   igualdad (también sin votos), 1 y 1. Premia al que gana con autoridad. `chk_league_match_result` exige votos y puntos coherentes con la
   regla; `matchPoints` (`src/lib/leagues/rules.ts`) y el cierre en SQL la repiten.
5. **Cierre perezoso**: no hay programador de tareas. Al leer una liga o un partido, los partidos vencidos congelan votos y puntos
   (`closeDueMatches`, idempotente con `closed_at IS NULL` y `SKIP LOCKED`) y la temporada sin partidos abiertos pasa a terminada. Quien
   mira no nota la diferencia: el estado de la ventana sale de `closes_at`.
6. **Calendario** por el método del círculo (con impares, un libre por jornada); las divisiones comparten la numeración de las jornadas y
   todos los partidos se crean al empezar la temporada. **Tabla**: puntos, diferencia (suma de márgenes en puntos porcentuales), victorias y
   orden de alta.
7. **Temporadas**: solo quien creó la liga empieza la siguiente, con la anterior terminada; suben los `k` primeros de cada división y bajan
   los `k` últimos de la de arriba (`k` = 1–3, menos de la mitad de la división más chica). Mismos participantes.
8. **Moderación** como una lista: `league.moderation_status` y `moderation_action.league_id`; oculta, la página da 404 y sus duelos muestran
   la miga sin título. Sin aviso a quien la creó (como los conciertos compartidos).

## Consecuencias

- Un partido cerrado muestra el reparto a todos con sus votos congelados; uno abierto solo a quien votó, como cualquier duelo.
- Una liga grande crea cientos de duelos en una transacción; el límite por cuenta acota el volumen.
- Quedan fuera: avisos de jornada, "Tus duelos de hoy" en Inicio, la división actual en la ficha del catálogo, ida y vuelta y editar
  participantes entre temporadas.
