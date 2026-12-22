## Why

Un torneo oficial se arma, se publica y se retira (fases 1–3), pero **no se puede borrar**: un borrador equivocado, un duplicado o una prueba se
quedan para siempre en `/admin`. El borrado normal de una Lámina (`DELETE /api/me/cards/<id>`) no sirve: un admin no es dueño del cuadro
(es de la cuenta curadora) y, además, borrar el cuadro de origen de un torneo ya jugado lo dejaría como un torneo de la comunidad sin la
marca «Oficial», sin que nadie lo haya decidido.

## What Changes

- **Borrar un torneo oficial** (nueva acción de `/admin` y de la página del cuadro, junto a publicar y retirar), solo con `editorial.publish`.
- **Reglas, hechas cumplir en el servicio y no solo en la interfaz:**
  - solo un torneo oficial que **no esté publicado** (borrador o retirado): uno publicado se retira primero, a propósito en dos pasos;
  - solo si **nadie lo jugó**: si existe el cuadro de cualquier otra cuenta (público o privado), se rechaza con `OFFICIAL_TOURNAMENT_PLAYED`
    y el torneo se queda retirado. Los cuadros de la gente nunca se tocan.
- **Qué se borra:** el cuadro oficial con sus participantes y elecciones, y el torneo y sus entradas. Nada más.
- **Rastro:** el borrado deja una fila en la tabla nueva `official_tournament_deletion` (migración **0122**) con quién lo hizo, cuándo, el título,
  el tipo y el tamaño del torneo. `editorial_action` no sirve: sus filas se borran en cascada con el cuadro, y cambiar su clave foránea dejaría filas
  huérfanas que impedirían eliminar a sus autores en todo el sistema.
- La interfaz pide confirmación explícita («No se puede deshacer») y vuelve a `/admin`.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `tournaments`: borrado de torneos oficiales no publicados y sin jugadas.

## Impact

- Migración `drizzle/0122_official_tournament_deletion.sql` (tabla nueva) + `src/db/schema.ts` + `docs/03-data/sql-model.md`.
- `src/services/laminas/official.ts` (`deleteOfficialBracket`), ruta `DELETE /api/admin/editorial/tournaments/[id]`, cliente en
  `src/lib/api/laminas.ts`, `use-bracket-game.ts` y el bloque de controles oficiales de `BracketWorkspace`; código `OFFICIAL_TOURNAMENT_PLAYED`.
- `docs/04-api/contracts.md` y `errors.md` (`OFFICIAL_TOURNAMENT_PLAYED` y `OFFICIAL_TOURNAMENT_PUBLISHED`), `docs/05-features/tournaments.md`; el smoke `official-tournaments` se amplía.
