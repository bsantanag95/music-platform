## Context

`add-anonymous-tournament-play` dejó en la página del torneo: un cuadro de vista previa armado en el servidor (`tournamentPreviewBracket`, a partir
de `getTournamentPage`), el juego local (`AnonymousTournamentPlay`) y el guardado al volver con sesión en `/tournaments/<id>?guardar=1`
(`SaveAnonymousPlay`). En el cuadro compartido, sin sesión, se muestra `LaminaCta` con la intención de Lámina.

## Goals / Non-Goals

**Goals:** jugar sin cuenta desde el cuadro compartido, con lo mismo que ya existe.

**Non-Goals:** jugar con la siembra del cuadro compartido; guardar con el título del cuadro compartido; cambiar el flujo con sesión.

## Decisions

### D1. La siembra del torneo
La vista previa sale de `getTournamentPage(tournamentId, null)` + `tournamentPreviewBracket`, igual que en la página del torneo. Las elecciones se
guardan por ronda y cruce: si se jugara con la siembra del cuadro compartido (que su dueño puede haber cambiado), al guardarlas en un cuadro nuevo
con la siembra del torneo no encajarían. Además la copia del navegador es una por torneo: jugar en un lugar y seguir en el otro es lo mismo.

### D2. Guardar en la página del torneo
La intención `torneo` vuelve a `/tournaments/<id>?guardar=1`, donde ya se guarda. El cuadro se crea con el título del torneo, no con el del cuadro
compartido (con sesión, «Arma la tuya» desde un cuadro toma su título): aceptado, el título se puede cambiar en el propio cuadro.

### D3. Sin página, lo de hoy
Un torneo sin página (oficial retirado) no se juega sin cuenta: `getTournamentPage` devuelve `null` y queda la invitación al registro.

## Risks / Trade-offs

- [Una consulta más pesada en el cuadro compartido sin sesión (`getTournamentPage`)] → solo sin sesión y solo en cuadros; es la misma que abre la
  página del torneo.
