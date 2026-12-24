## Context

`tournament.stats` (migración 0123) guarda por torneo `{finished, finalRound, entries: [{seed, champion, finals, won, played, typicalRound}]}`,
calculado en `recomputeTournament` con todos los cuadros que cuentan (cualquier audiencia, sin nombres). `getEntityTournaments` arma la
sección «Torneos» con el palmarés de la comunidad en torneos con página (`hasPage()`) y ≥ `COMMUNITY_MIN_PLAYS` jugadas.

## Goals / Non-Goals

**Goals:** cifras de los jugadores por entidad, sumadas entre torneos; lista de quién la coronó respetando la audiencia de cada cuadro.

**Non-Goals:** ranking global entre entidades («los más coronados»), gráficos, estadísticas por persona, ligas y torneos en vivo.

## Decisions

- **D1. Mismo universo que el palmarés.** Torneos con página y al menos 3 jugadas. Un torneo sin página no se puede abrir para comprobar
  la cifra, y con menos de 3 jugadas la página tampoco muestra sus estadísticas.
- **D2. Cifras desde `tournament.stats`.** Una consulta une `tournament_entry` (la entidad y su siembra) con
  `jsonb_array_elements(tournament.stats->'entries')` por siembra y suma `champion`, `finals`, `won`, `played` y `stats->>'finished'`. No se
  recalcula al abrir la ficha: lee lo guardado, como el palmarés (puede ir un recálculo por detrás hasta que alguien abra el torneo).
- **D3. Texto.** «Campeón en X de Y cuadros terminados · finalista en Z · ganó el P % de sus cruces», con «en N torneos». Sin cuadros
  terminados no se muestra el bloque.
- **D4. «Lo coronaron» con la visibilidad de siempre.** Cuadros de esos torneos cuya final (`bracket_pick` de `bracketFinalRound`, lugar 0) ganó
  la entidad, elegida a mano, que quien mira puede ver: `public` de perfiles que puede ver, `followers` si la sigue, y los propios; sin
  moderación, sin bloqueos en ningún sentido, de cuentas activas; nunca el cuadro oficial de origen. Hasta 6, los más recientes, con
  «@usuario · título» y enlace a `/users/<u>/cards/<id>`; «ves N de M» con M = veces campeón (D2).
- **D5. Coherencia N ≤ M.** N cuenta solo cuadros terminados de esos mismos torneos; M ya los incluye, porque un cuadro visible también
  cuenta en las cifras.

## Risks / Trade-offs

- Las cifras de un torneo que nadie abrió desde su último cambio pueden ir atrasadas; N (en vivo) podría superar por un momento a M. Se muestra
  `min(N, M)` como «ves» y M nunca baja de N.
- Mostrar en la ficha del campeón los cuadros de seguidores es una exposición nueva (antes solo en el perfil del dueño): por eso Privacidad
  y Ayuda lo dicen en el mismo cambio.
