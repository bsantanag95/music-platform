## Why

Al jugar un torneo («Arma la tuya», o guardar lo jugado sin cuenta), el cuadro nace siempre «Solo yo», aunque la persona haya elegido en
Ajustes → Privacidad y audiencia con qué audiencia nace lo que agrega. Quien quiere que sus seguidores vean sus cuadros tiene que
publicarlos uno por uno, y quien no tocó sus ajustes juega torneos que nadie ve, al contrario de las tier lists y los Tops, que ya nacen
con la audiencia de las listas.

## What Changes

- El cuadro que se crea al jugar un torneo existente (`joinTournament`: «Arma la tuya», incluido un torneo oficial, y guardar lo jugado sin
  cuenta) nace con la audiencia por defecto de la persona; sin preferencia («Según el tipo»), con la de las listas: `followers`.
- El cuadro con el que alguien **crea** un torneo sigue naciendo «Solo yo»: hacerlo visible publica la página del torneo, y eso sigue
  siendo un gesto explícito.
- La actividad no cambia de regla: un cuadro se anuncia solo cuando tiene campeón; ahora, con la audiencia con la que nació.
- «Aplicar a lo existente» sigue sin tocar los cuadros: los ya creados conservan su audiencia.
- Textos: el control de Ajustes, la Ayuda (audiencia de cada registro y Juegos) y la doc de torneos dicen que los cuadros de un torneo que
  juegas nacen con tu audiencia por defecto.

## Capabilities

### New Capabilities

### Modified Capabilities

- `tournaments`: «Arma la tuya sobre un cuadro» — el cuadro nace con la audiencia por defecto de la cuenta, no «Solo yo».
- `default-audience`: la preferencia alcanza también al cuadro que se crea al jugar un torneo.

## Impact

- `src/services/laminas/brackets.ts` (`insertBracket` recibe la audiencia; `joinTournament` la resuelve con
  `resolveNewContentAudience(ownerId, "list")`).
- Tests de servicio y de ruta de «Arma la tuya» y de guardar lo jugado sin cuenta; `scripts/smoke-test-brackets.ts` si comprueba la
  audiencia; E2E de cuadros si da por hecho que nace privado.
- `messages/{es,en}/users.json` (control de Ajustes), `messages/{es,en}/info.json` (Ayuda) y su fecha en `src/lib/info-pages.ts`;
  `docs/05-features/tournaments.md`.
- Sin migración, sin cambio de contrato de API (la respuesta ya trae `audience`).
