## Why

El enlace que más se comparte de un torneo es el cuadro de alguien con su campeón (`/users/<u>/cards/<id>`). Desde `add-anonymous-tournament-play`
se puede jugar sin cuenta en la página del torneo, pero en el cuadro compartido el botón sin sesión sigue llevando al registro: justo donde llega
más gente nueva se le pide una cuenta antes de jugar.

## What Changes

- En el cuadro compartido de otra persona, un visitante sin sesión ve el mismo bloque «Jugar» que en la página del torneo y juega ahí mismo, en la
  misma pantalla de juego, sin escribir nada en el servidor.
- Juega **con la siembra del torneo**, no con la del cuadro compartido (su dueño puede haberla cambiado): así lo jugado es lo mismo que en la página
  del torneo, comparte con ella la copia del navegador (`tournament-play:<id>`) y encaja al guardarlo.
- «Guarda tu cuadro» / «Ya tengo cuenta» usan la intención `torneo` ya existente: al volver con sesión se guarda en la página del torneo.
- Si el torneo no tiene página (un torneo oficial retirado), queda lo de hoy: la invitación al registro con la intención de Lámina.
- Sin migración, sin cambios de API. La Ayuda ya dice que los torneos de cuadro se juegan sin cuenta: no cambia. Doc de torneos y feature map.

## Capabilities

### Modified Capabilities
- `tournaments`: «Arma la tuya» sin sesión en un cuadro compartido pasa de «ir al registro» a «jugar en el navegador».

## Impact

- `src/app/[locale]/users/[username]/cards/[id]/page.tsx`: sin sesión, `AnonymousTournamentPlay` con el cuadro de vista previa del torneo.
- Reutiliza `tournamentPreviewBracket`, `AnonymousTournamentPlay` y `SaveAnonymousPlay`; ningún componente nuevo.
- `docs/05-features/tournaments.md`, feature map y E2E.
