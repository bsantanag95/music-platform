## 1. Página del cuadro compartido

- [x] 1.1 Sin sesión y con página del torneo: `AnonymousTournamentPlay` con la vista previa del torneo; sin página, `LaminaCta` como hoy.
- [x] 1.2 `pnpm run i18n:client-messages`.

## 2. Docs

- [x] 2.1 `docs/05-features/tournaments.md` y feature map (la Ayuda ya lo cubre).

## 3. Verificación

- [x] 3.1 E2E: jugar sin cuenta desde el cuadro compartido con una siembra cambiada y seguir en la página del torneo.
- [x] 3.2 `pnpm run verify`, `vitest run src/test src/i18n scripts`, E2E completo, recorrido en el navegador.
