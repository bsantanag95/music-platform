## Context

Un torneo oficial es un `tournament` cuyo `origin_list_id` es un cuadro (`user_list`, `kind = 'bracket'`) de la cuenta curadora. Cada persona que lo
juega tiene su propio `user_list` con `tournament_id` (FK `RESTRICT`, `uq_user_list_owner_tournament`). Si se borra el cuadro de origen, el torneo
sobrevive con `origin_list_id = NULL` (`SET NULL`): para un torneo jugado eso lo convertiría en uno de la comunidad, sin la marca «Oficial».
`editorial_action.list_id` es `NOT NULL ... ON DELETE CASCADE`, así que borrar el cuadro borra también su rastro (publicó, retiró…).

## Decisions

### D1. Solo sin jugadas y no publicado
Borrar es para lo que **no llegó a nadie**: borradores y retirados que nadie jugó. Un torneo jugado se queda retirado (la página y la lista se
cierran, los cuadros de la gente siguen suyos). Convertirlo en «torneo de la comunidad» o borrar los cuadros ajenos son decisiones que no se
toman con un botón. «Jugado» = existe cualquier `user_list` con ese `tournament_id` distinto del cuadro de origen, sea público o privado.

### D2. Dos pasos para uno publicado
Un publicado MUST retirarse antes: evita borrar con un clic lo que está a la vista, y retirar ya es la acción que cierra la página.

### D3. Transacción, bloqueo y orden
Una transacción: `SELECT … FOR UPDATE` del cuadro de origen, nueva comprobación de las reglas, fila en `official_tournament_deletion`,
`DELETE` del `user_list` (cascada a ítems y elecciones; el torneo queda con `origin_list_id` nulo) y `DELETE`
del `tournament` (cascada a `tournament_entry` y `listen_link`). Si entre tanto alguien juega, la comprobación dentro del bloqueo lo rechaza.
`uq_user_list_owner_tournament` y `user_list.tournament_id RESTRICT` son la red de seguridad: si hubiera otro cuadro, el borrado del
torneo falla en vez de dejar datos huérfanos.

### D4. El rastro sobrevive: tabla propia (migración 0122)
`official_tournament_deletion (actor_id RESTRICT, title, entity_type, size, created_at)`: quién, cuándo y qué. Se descartó cambiar
`editorial_action.list_id` a `SET NULL`: dejaría filas huérfanas con `actor_id RESTRICT` que impedirían eliminar la cuenta de cualquiera que haya
publicado algo y obligarían a cambiar la limpieza de muchos smoke tests y del E2E; una tabla aparte no toca nada existente. Sin relleno de datos.

### D5. Interfaz
Botón «Borrar torneo» en los controles oficiales de la página del cuadro, solo con el torneo no publicado. Si ya lo jugaron, el servicio lo
rechaza y la interfaz lo explica (un texto fijo ya avisa que solo se borra si nadie lo jugó): la página del cuadro no sabe cuántos lo jugaron.
Pide confirmar. `/admin` muestra el estado y enlaza a esa página; no duplica el botón.

### D6. Qué no entra
Borrar o convertir torneos jugados, deshacer un borrado, borrar en lote, borrar torneos que no son oficiales (siguen el camino de siempre).

## Risks

- Ninguno sobre datos existentes: tabla nueva, sin cambios a las que ya hay.
- Carrera «alguien lo juega justo ahora»: resuelta por el bloqueo y la comprobación dentro de la transacción (D3).
