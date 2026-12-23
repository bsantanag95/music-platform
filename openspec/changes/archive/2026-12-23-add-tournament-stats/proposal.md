## Why

La página de un torneo de cuadro muestra un solo resultado: el cuadro de la comunidad, que dice quién gana cada cruce, pero no cuánto respaldo
tuvo cada participante. No se puede ver, por ejemplo, cuántas veces la gente eligió campeón a cada artista, quién llega a la final aunque pierda, o
quién gana muchos cruces sin llegar lejos. Son los números que más se comentan y comparten de un torneo.

## What Changes

- Nueva sección «Estadísticas» en la página del torneo (`/tournaments/<id>`): una tabla con cada participante y
  - **Veces campeón**: en cuántos cuadros fue elegido campeón, y su porcentaje sobre los cuadros terminados.
  - **Veces en la final**: en cuántos cuadros terminados llegó a la final (campeón o finalista).
  - **Cruces ganados**: duelos ganados sobre duelos jugados, con su porcentaje.
  - **Ronda típica**: hasta dónde llega normalmente (la mediana de la ronda alcanzada en los cuadros terminados): «Campeón», «Final»,
    «Semifinales», …, «Fase de grupos».
- Ordenada por veces campeón, luego veces en la final, luego cruces ganados y por último la siembra.
- Cuentan las mismas jugadas que el cuadro de la comunidad: cuadros visibles de cuentas activas, de cualquier audiencia, sin nombres, y solo las
  elecciones hechas a mano. Un cuadro está **terminado** si su final se eligió a mano.
- Como el cuadro de la comunidad, se muestra solo desde 3 jugadas: con menos, la tabla permitiría deducir las elecciones de un cuadro privado.
- Se calcula en el mismo recálculo que el cuadro de la comunidad y se guarda por torneo (nueva columna `tournament.stats`, migración `0123`);
  la migración marca todos los torneos como viejos para que se calculen al próximo acceso.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `tournaments`: el resultado guardado incluye estadísticas por participante, y la página del torneo las muestra.

## Impact

- `drizzle/0123_tournament_stats.sql` + `src/db/schema.ts` + `docs/03-data/sql-model.md`.
- `src/lib/brackets/stats.ts` (puro, con tests y propiedades), `src/services/tournaments/recompute.ts`, `getTournamentPage`.
- `src/app/[locale]/tournaments/[id]/page.tsx` + un componente de tabla; textos ES/EN.
- `docs/05-features/tournaments.md`; Ayuda (ES/EN) y su fecha. Sin cambios de API pública.
