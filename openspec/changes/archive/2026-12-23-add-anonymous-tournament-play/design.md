## Context

`/tournaments/<id>` muestra «Arma la tuya» (`PlayTournamentButton`) solo con sesión: crea el cuadro propio (`POST /api/tournaments/[id]/play`)
y lleva al editor `/me/cards/<id>`, donde `useBracketGame` aplica cada elección con las reglas puras de `src/lib/brackets/seed.ts` y la guarda
(`PUT /api/me/cards/[id]/picks`). Sin sesión no hay botón. Las intenciones (`src/lib/laminas/intent.ts`) ya devuelven a alguien al mismo lugar
tras autenticarse; el voto de un duelo sin sesión lo emite la página al volver, nunca el flujo de autenticación (ADR 0082).

## Goals / Non-Goals

**Goals:** jugar un torneo entero sin cuenta; no perder lo jugado al registrarse; que el guardado no abra una vía de votos sin cuenta.

**Non-Goals:** contar votos sin cuenta; compartir la imagen de un cuadro no guardado; jugar sin cuenta ligas, torneos en vivo o duelos (los duelos
ya tienen su intención); sincronizar entre dispositivos; jugar sin cuenta desde el cuadro compartido de otra persona (su botón sigue igual).

## Decisions

### D1. El mismo juego, con estado local
Un `useLocalBracketGame` con la misma forma que `BracketGame` (`bracket`, `rounds`, `pick`, `resolveMany`, …) para que `BracketPlay` no cambie.
Los ítems son las entradas del torneo (id = id de la entrada, siembra del torneo); `pick` aplica `applyPick` en memoria y guarda en el navegador.
«No conozco a ninguno» resuelve por siembra (sin cuenta no hay notas) y sigue marcándose automática. Alternativa descartada: crear un cuadro
anónimo en la base — abre escrituras sin cuenta y limpieza de huérfanos.

### D2. `localStorage`, por torneo, 30 días
Clave `tournament-play:<id>` con `{ v: 1, picks, savedAt }`; se descarta si caduca, si su versión no es la actual o si no encaja con las entradas.
`localStorage` y no `sessionStorage`: sobrevive al ida y vuelta de Google en otra pestaña y a volver otro día. No guarda nada personal.

### D3. Guardar al volver: una petición, validada en el servidor
Intención `torneo=<uuid>` → destino `/tournaments/<id>?guardar=1`. Con sesión, la página lee la copia local y llama a
`POST /api/tournaments/[id]/play` con `{ title, picks }`, donde cada `winner` es la referencia del participante (artista, disco o canción), no un
id de ítem que todavía no existe. El servicio crea el cuadro y, justo después, traduce cada participante a su ítem y aplica las elecciones con
`setBracketPicks` (las mismas reglas que `PUT …/picks`, en su transacción: entran todas o ninguna). Si no encajan (el torneo cambió) → el cuadro
queda sin elecciones y la respuesta lo dice (`picksDropped: true`) para avisar. Crear y aplicar no van en una sola transacción: si fallan las
elecciones, el cuadro vacío es justo el resultado que se quiere. Si ya tenía cuadro en ese torneo → `existing: true`, no se toca y se avisa que se quedó el suyo.
La copia local se borra en cuanto el servidor responde.

### D4. Solo votan cuentas
Nada de lo jugado sin cuenta llega al servidor antes de guardar; al guardar cuenta como cualquier cuadro (las elecciones a mano cuentan, las
automáticas no). No hay vía nueva de votos sin cuenta, así que no hace falta límite propio.

### D5. Dónde aparece
Página del torneo: «Jugar» (y «Ya tengo cuenta») en lugar de la invitación a registrarse; con elecciones guardadas, «Guarda tu cuadro», «Ya tengo
cuenta» y «Seguir jugando» (o «Ver tu cuadro» con campeón, que se muestra como «Tu campeón: …»). La pantalla de juego no cambia: al terminar vuelve a
la página, donde esa es la acción principal. Con sesión y una copia pendiente sin `?guardar=1`, se ofrece «Guardar lo que jugaste sin cuenta».
El cuadro de vista previa lo arma el servidor (`tournamentPreviewBracket`) con los participantes de la página del torneo.

## Risks / Trade-offs

- [Lo jugado se pierde si se borra el almacenamiento o se cambia de dispositivo] → aceptado; el aviso lo dice.
- [Un torneo oficial retirado entre jugar y guardar] → `playTournament` ya responde 404; la página lo explica y borra la copia.
- [Dos pestañas jugando el mismo torneo] → gana la última escritura; aceptado.
