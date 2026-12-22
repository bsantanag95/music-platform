## 1. Datos

- [ ] 1.1 Migración `0122_official_tournament_deletion.sql` (tabla nueva), espejo en `schema.ts` y `docs/03-data/sql-model.md`.

## 2. Servicio y API

- [ ] 2.1 `deleteOfficialBracket(actorId, id)` en `src/services/laminas/official.ts` con las reglas de D1–D3 y el código `OFFICIAL_TOURNAMENT_PLAYED`.
- [ ] 2.2 Ruta `DELETE /api/admin/editorial/tournaments/[id]` (`editorial.publish`), cliente `deleteOfficialBracket` y `pnpm run api:contracts`.

## 3. Interfaz y textos

- [ ] 3.1 Botón «Borrar torneo» con confirmación en los controles oficiales (`use-bracket-game.ts`, `BracketWorkspace`), es y en; `pnpm run i18n:client-messages`.

## 4. Pruebas y documentación

- [ ] 4.1 Tests de la ruta y del componente; el smoke `official-tournaments` cubre: borrador, retirado, publicado (rechazo), jugado (rechazo), rastro y que nada ajeno se toca.
- [ ] 4.2 `docs/04-api/contracts.md`, `errors.md`, `docs/05-features/tournaments.md`; Ayuda solo si cambia lo que promete (no, es de administración).
- [ ] 4.3 `pnpm run verify` con smokes, migración aplicada en la BD de scratch, E2E y recorrido en el navegador.
