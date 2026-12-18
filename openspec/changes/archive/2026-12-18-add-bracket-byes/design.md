## Context

Hoy el cuadro se arma con un tamaño elegido de antemano (4 a 64). `fittingBracketSize` baja al mayor que cabe si faltan participantes,
y todas las reglas de `src/lib/brackets/seed.ts` asumen que hay exactamente tantos participantes como lugares. Las filas de
participantes (`user_list_item`, `tournament_entry`) y el formato (`lamina_format`, `tournament.size`) se escriben una vez al crear;
solo la siembra puede cambiar después (`PUT …/seeds`).

## Goals / Non-Goals

**Goals:** pases directos en la eliminación directa, tamaño automático, formulario sin el selector y con contadores correctos, y editar
participantes antes de jugar.

**Non-Goals:** pases directos en grupos (un grupo de 3 cambia la tabla y los cruces); torneos en vivo y ligas, que tienen su propio
modelo; cambiar participantes de un torneo que ya jugó otra persona.

## Decisions

### D1. El tamaño es la menor potencia de 2 que contiene a los participantes

`bracketSlots(n)` = menor de 4, 8, 16, 32, 64 que es ≥ n. Con más de 64 entran los 64 primeros de la siembra propuesta (mejor nota del
dueño; en músicos, el orden de elección). El mínimo sigue siendo 4. `lamina_format` y `tournament.size` guardan ese tamaño; las filas de
participantes son solo los reales. No hace falta migración: ningún `CHECK` exige que coincidan.

Alternativa descartada: guardar los pases directos como filas vacías. Obligaría a cambiar FKs y `CHECK`s de `user_list_item` y
`tournament_entry` para algo que se deduce del número de participantes.

### D2. El pase directo se deduce, no se guarda

En la siembra estándar de un cuadro de tamaño S, las siembras de n+1 a S no existen. Como n > S/2, cada una cae frente a una de las
mejores siembras (1, 2, …) y nunca dos pases directos se cruzan. `knockoutRounds` arma esos cruces con un solo participante, `bye: true`
y el ganador ya puesto, así que la segunda ronda se llena sola. Un cruce con pase directo:

- no se puede elegir (`isValidPick` exige los dos lados), no está en `livePicks` (no se guarda en `bracket_pick`) y no es una
  preferencia del resultado de la comunidad;
- no cuenta para el momento («Así quedará» sigue hasta la primera elección real), ni para «N de M cruces», ni en el camino del campeón,
  ni en «cruce anterior».

`BracketMatch` gana el campo `bye`; todo lo que hoy lee `a`/`b` sigue funcionando porque `b` es `null` y el ganador ya está.

### D3. Grupos: sin pases directos

En grupos entra el mayor cuadro que cabe (8, 16, 32 o 64), como hoy; el formulario dice cuántos quedan fuera. En la página del cuadro solo
se puede reemplazar a un participante, porque quitar o agregar cambiaría el número de grupos.

### D4. Editar participantes antes de jugar

`PUT /api/me/cards/[id]/participants` con `{ targetIds }` en orden de siembra. El servidor exige, con el cuadro bloqueado: que sea del
dueño y el cuadro de origen del torneo, que no tenga elecciones, que ningún otro cuadro juegue ese torneo y, en grupos, el mismo número
de participantes. Valida los objetivos como el alta (tipo, y personas en músicos), reescribe `user_list_item` y `tournament_entry`, y
actualiza `lamina_format` y `tournament.size`. Los enlaces «Escuchar» de quien sale se borran. La siembra es la que manda el cliente: el
reemplazo toma el lugar del que sale y lo agregado va al final.

En la página, «Editar participantes» convive con «Cambiar la siembra» (no a la vez). Cada participante tiene «Quitar» y «Reemplazar», y
abajo un buscador para agregar mientras haya menos de 64. Se guarda o se descarta como la siembra.

### D5. Formulario de alta

Sin «Tamaño». Debajo de lo elegido: «13 elegidos · cuadro de 16 con 3 pases directos», «Faltan 2 para el mínimo de 4» o, en grupos,
«Entran 16: quedan fuera 3». El buscador se cierra al llegar a 64. `size` del pedido pasa a opcional y el servidor lo ignora.

## Risks / Trade-offs

- [Una discografía de canciones larga arma un cuadro de 64] → el dueño quita lo que sobra en «Editar participantes» antes de jugar.
- [Clientes con el formulario viejo mandan `size`] → se acepta y se ignora.
