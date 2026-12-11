## Why

La fase 4 de `docs/05-features/tournaments.md` (§4, §12): el formato **Grupos + eliminación**. Hoy un cuadro es solo eliminación directa:
con 32 participantes, la mitad se va tras un único duelo. La fase de grupos da a cada participante tres duelos antes de decidir quién pasa,
y es el formato que la gente reconoce de los mundiales.

## What Changes

- Un cuadro (y su torneo) tiene formato: **eliminación directa** (como hasta ahora) o **grupos + eliminación**, con 8, 16, 32 o 64
  participantes en grupos de 4. Los grupos se arman desde la siembra por bombos (cada grupo con un participante de cada bombo).
- Cada grupo juega todos contra todos (6 duelos); pasan los 2 primeros. Desempata el duelo entre ellos y, si sigue el empate, la siembra.
- La eliminación empieza cuando todos los grupos están decididos: primeros contra segundos de otro grupo, con el cuadro estándar.
- Las elecciones de grupo se guardan como las del cuadro (`bracket_pick`, ronda 0): cuentan para el resultado de la comunidad, "Resolver
  por mis notas" y "No conozco a ninguno" funcionan igual, y cambiar un resultado de grupo borra las elecciones de eliminación que dependían
  de él (con aviso).
- El cuadro de la comunidad resuelve cada duelo de grupo con el mismo criterio que la eliminación (votos directos, estimación, nota de la
  casa, siembra) y arma sus tablas y su eliminación.
- La página del cuadro, la del torneo y las Láminas muestran las tablas de grupos y la eliminación. "Arma la tuya" copia el formato.
- Migración `0115`: formato del torneo, formatos `g8`…`g64` de la Lámina y ronda 0 en `bracket_pick`. ADR 0084.

## Capabilities

### New Capabilities

- `bracket-groups`: el formato de grupos + eliminación del cuadro personal (grupos, tabla, desempate, paso a la eliminación).

### Modified Capabilities

- `tournaments`: el torneo guarda el formato; el cuadro de la comunidad incluye la fase de grupos.
- `tournament-page`: la página muestra las tablas de grupos de la comunidad.

## Impact

- `drizzle/0115_*.sql`, `src/db/schema.ts`, `docs/03-data/sql-model.md`.
- `src/lib/brackets/` (reglas puras: grupos y cuadro según el formato), `src/services/laminas/brackets.ts`,
  `src/services/tournaments/*`, `src/services/share/targets/{bracket,tournament}.ts`.
- `BracketCreateForm`, `BracketEditor`, `BracketRoundsView`, página del torneo; mensajes es/en; API de creación y de elecciones.
- Docs: `tournaments.md`, ADR 0084, Ayuda.
