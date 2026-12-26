## Context

Mockups en `mockups/winner-stays-2026-12/`; elegida la **B, «Torre»** (2026-12-26), con la torre resumida desde 15 participantes.

Un cuadro personal es una lista `kind = 'bracket'` con sus elecciones en `bracket_pick (round, slot, winner)`, dentro de un `tournament` con
participantes fijos (ADR 0082, 0083). Grupos + eliminación entró como segundo formato sin tablas nuevas (ADR 0084). Las reglas son funciones
puras que comparten cliente y servidor (`src/lib/brackets/seed.ts`).

## Goals / Non-Goals

**Goals:** jugar el formato de principio a fin, con y sin cuenta; que cada duelo cuente como voto; no duplicar el motor.

**Non-Goals:** video, en vivo, músicos, torneos oficiales del formato, vista vertical «Para grabar».

## Decisions

### D1. Tercer formato del cuadro, no tablas nuevas

`BracketLayout` suma `winner_stays`. Cada duelo es una ronda con un solo cruce: el duelo _i_ (desde 1) es `(round = i, slot = 0)`, entre quien
ganó el anterior y el participante _i + 1_. `a` es siempre el lado izquierdo y `b` el derecho: el ganador conserva el suyo.

Así sirven sin cambios de concepto `bracketRounds`, `isValidPick`, `nextOpenMatch`, `bracketChampion` (la última ronda), las preferencias por
pares, el juego sin cuenta, el código para compartir y «Arma la tuya».

_Alternativa:_ tablas propias. Descartada: repetiría torneo, participantes, audiencia, moderación, triggers y enlaces.

### D2. Cambiar un duelo anterior borra todos los que siguen

En un cuadro sobreviven las elecciones cuyo ganador todavía llega a su cruce. Aquí no sirve: si cambia el duelo 3, el ganador del 5 puede
seguir «llegando» pero contra otro rival, y contaría como voto un enfrentamiento que nadie vio. En `winner_stays`, `applyPick` quita toda
elección con ronda mayor si el ganador cambia. «Duelo anterior» muestra el duelo sin borrar nada, como hoy en un cuadro, y elegir al otro
avisa cuántos duelos se borran.

### D3. Esquema (migración 0129)

- `chk_user_list_lamina_format`: suma `lamina_format ~ '^w([4-9]|[1-5][0-9]|6[0-4])$'` para `kind = 'bracket'`. El número es el de participantes.
- `chk_tournament_format`: suma `winner_stays`. `chk_tournament_size`: las potencias de 2 siguen exigidas en los otros dos formatos; en este,
  de 4 a 64. `chk_tournament_groups_size` hoy exige 8 o más a todo lo que no sea eliminación directa: pasa a aplicar solo a grupos.
- `chk_bracket_pick_round`: hasta 63. `chk_bracket_pick_slot`: desde la ronda 7, solo `slot = 0`.
- `tournament.entry_order TEXT`: `random`, `strong_last` o `manual`; obligatorio en `winner_stays` y nulo en los demás (`CHECK`).

`BracketSize` deja de describir todos los tamaños. Se agrega un tipo para el número de lugares y los consumidores que recorren
`BRACKET_FORMATS` (feed, Mis juegos) usan una expresión SQL común de la ronda final (`N − 1` en este formato), en un solo lugar.

### D4. El orden de entrada

- `random`: lo sortea el servidor al crear. `strong_last`: de menor a mayor nota del dueño; quienes no tienen nota entran primero, en el
  orden elegido. `manual`: el orden recibido.
- Es la siembra del torneo, así que «Arma la tuya» la hereda. `PUT /seeds` se rechaza en este formato: cambiar el orden en un solo cuadro rompería la comparación.
- Antes de jugar, el creador puede cambiar participantes con la ruta que ya existe. Con `random` se vuelve a sortear.
- **La sorpresa es de la interfaz, no un secreto.** El cliente juega sin esperar al servidor y recibe la lista entera; quien mire la red puede
  verla. Se acepta: no hay nada que ganar haciendo trampa. Ninguna pantalla muestra a los que faltan, y los listados previos van por nombre.

### D5. La racha

Duelos ganados seguidos **a mano**. Una elección automática («No conozco a…») mantiene a quien venía ganando, pero ni suma ni corta. La mejor
racha es la más larga; con empate, la que ocurrió antes. Función pura en `src/lib/brackets/winner-stays.ts`, usada por el juego, el final, la imagen y el recálculo.

### D6. «No conozco a…»

En el primer duelo dice «No conozco a ninguno» y resuelve como hoy: la mejor nota propia y, sin notas, quien entró antes. Desde el segundo
nombra al que entra y deja a quien venía ganando. Se guarda con `automatic = true`. No hay «Resolver por mis notas».

### D7. Resultado de la comunidad

No se simula una partida de la comunidad: saldría un campeón que depende del orden. Se cuenta con quién terminó cada partida.

- `stats.entries` suma `bestRun`. `champion`, `won` y `played` se calculan igual; `finals` y `typicalRound` no se muestran.
- Una partida cuenta como terminada si tiene campeón y este ganó al menos un duelo a mano.
- `champion_seed` es quien más partidas ganó (empate: más duelos ganados, luego quien entró antes); `finalist_seed` y `result` quedan nulos.
  Las lecturas que exigen `result` tratan aparte este formato.
- Desde 3 jugadas, como los cuadros. Las rachas se muestran sin nombres ni enlace a la partida: hay partidas privadas.

### D8. No entra en «Los más coronados» ni en «Lo que dicen los cuadros»

El último en entrar gana con un duelo; sumarlo con cuadros mezclaría cifras que no se comparan. Sí aparece en el palmarés de la ficha (campeón,
con su formato) y cada elección hecha a mano suma a su torneo. Tampoco ocupa el lugar del cuadro destacado en la portada.

### D9. Pantalla de juego

Componente propio, `WinnerStaysPlay`, con el mismo `useBracketGame`. `BracketPlay` gira alrededor de rondas, grupos y el cuadro como segunda
vista, que aquí no existen. Las piezas comunes (medio lado, foto y crédito, «Escuchar», foco, fondo inerte, `?view=play`) se extraen y se comparten.

- **Escritorio, hasta 14:** una fila por participante, de abajo hacia arriba en orden de entrada; tapados los que faltan.
- **Escritorio, desde 15:** cuántos faltan, «El siguiente», el duelo y los 5 últimos que cayeron (3 con poca altura), más «Ver a todos».
- **Teléfono, siempre:** una línea con los últimos que cayeron y cuántos faltan; tocarla abre la lista.
- El avance es una barra; con 14 o menos, puntos.
- Entre duelos el rival nuevo entra desde su lado; con movimiento reducido, sin animación. Cada cambio se anuncia a lectores de pantalla.

### D10. Direcciones y nombre

Alta en `/winner-stays/new` y vista en `/tournaments/winner-stays`, en inglés como las demás (ADR 0092). La partida sigue en `/me/cards/<id>` y
el torneo en `/tournaments/<id>`. En Mis juegos va en la pestaña Cuadros con su formato a la vista. En inglés, «Winner stays on».

### D11. Imagen para compartir

Campeón con su foto o carátula, su racha final y la mejor racha si es de otro. Es **una sola** imagen de participante, con su crédito, dentro
del tope de los formatos existentes. Reutiliza el tipo `bracket`, así que `share_event` no cambia. La del torneo es tipográfica, como hoy.

## Risks / Trade-offs

- **El orden decide mucho** → se elige y se explica al crear, es igual para todos y la racha se premia aparte.
- **Hay muchos lugares que suponen potencias de 2 o rondas** → el tipo nuevo obliga a que `tsc` los marque; test que recorre todos los formatos.
- **Aflojar los `CHECK` de `bracket_pick`** → el formato vive en otra tabla y no se puede cruzar en un `CHECK`; la validación con la lista
  bloqueada sigue siendo la barrera.
- **Ver una partida ajena revela el orden** → aceptado, igual que ver un cuadro terminado.

## Migration Plan

`0129` es aditiva y va antes del despliegue. Volver atrás exige borrar primero las partidas del formato; el código anterior no sabría leerlas. El
número de migración y el del ADR se confirman contra `main` al implementar.

## Open Questions

Ninguna que bloquee.
