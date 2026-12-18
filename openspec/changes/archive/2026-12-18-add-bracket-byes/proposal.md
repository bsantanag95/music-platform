## Why

Armar un cuadro obliga a elegir el tamaño antes de los participantes. Si faltan uno o dos, el cuadro baja a la mayor potencia de 2 que
cabe: con 63 de 64 queda en 32, y con 13 elegidos queda en 8. Además, el formulario deja bajar el tamaño después de llenar («13
elegidos de 8»), el aviso «Hacen falta al menos 4» no cambia al agregar, y en «Así quedará el cuadro» no hay forma de quitar, cambiar o
sumar a alguien sin borrar el cuadro y empezar de nuevo.

## What Changes

- El tamaño de la eliminación directa sale de cuántos participantes hay: la menor potencia de 2 que los contiene (13 → 16, 22 → 32),
  hasta 64. Los lugares que sobran son **pases directos** (byes, como en el tenis): las mejores siembras pasan a la segunda ronda sin
  jugar. Con más de 64 entran los 64 mejor valorados, como hoy.
- El formulario de alta pierde el selector de tamaño. Muestra cuántos van, el cuadro que sale y cuántos pases directos tendrá, o cuántos
  faltan para el mínimo, y no deja pasar de 64.
- Grupos + eliminación sigue sin pases directos: entra el mayor cuadro de grupos que cabe (8, 16, 32 o 64) y el formulario dice cuántos
  quedan fuera.
- En «Así quedará el cuadro», antes de jugar, el dueño de un torneo que nadie más jugó puede quitar, reemplazar y agregar participantes.
  El tamaño se recalcula. En grupos solo puede reemplazar.
- Nueva ruta `PUT /api/me/cards/[id]/participants`.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `bracket-laminas`: armar el cuadro (tamaño automático, pases directos, formulario), jugarlo con pases directos y editar los
  participantes antes de jugar.

## Impact

- `src/lib/brackets/seed.ts`, `view.ts`, `community.ts`: cruces con pase directo, que no cuentan como elección ni como voto.
- `src/services/laminas/brackets.ts`: alta sin tamaño pedido, `setBracketParticipants`.
- `BracketCreateForm`, `BracketWorkspace`, `BracketBoard`, `BracketRoundsView`, `BracketPlay` y la página del torneo.
- API: `PUT /api/me/cards/[id]/participants`; `size` de `POST /api/me/cards` para cuadros pasa a opcional e ignorado.
- Sin migración: `lamina_format` y `tournament.size` guardan el tamaño del cuadro (con los pases directos) y las filas de participantes
  son solo los reales; ningún `CHECK` exige que coincidan.
- Docs: `docs/05-features/tournaments.md`, `docs/04-api/contracts.md`, Ayuda si describe el tamaño.
