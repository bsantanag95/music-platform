## 1. Cálculo

- [ ] 1.1 `src/lib/brackets/stats.ts`: cifras por participante (D1), con tests y propiedades (eliminación, grupos, pases directos, sin terminar).
- [ ] 1.2 `0123_tournament_stats.sql` (columna + `change_version + 1`), `schema.ts`, `sql-model.md`.
- [ ] 1.3 `recomputeTournament` guarda `stats`; `getTournamentPage` las devuelve por participante.

## 2. Página

- [ ] 2.1 Sección «Estadísticas» con la tabla (D5), umbral (D4); textos ES/EN; `i18n:client-messages` si hace falta.
- [ ] 2.2 Tests de la página y del componente.

## 3. Docs

- [ ] 3.1 `docs/05-features/tournaments.md`; Ayuda (ES/EN) + fecha en `src/lib/info-pages.ts`.

## 4. Verificación

- [ ] 4.1 Smoke `tournaments` con cifras conocidas; `verify`, `vitest run src/test src/i18n scripts`, E2E, recorrido en el navegador; migrar ambas BD tras el merge.
