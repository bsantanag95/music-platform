## 1. Servidor

- [ ] 1.1 `services/games/award-sources.ts`: premios con ceremonias, categorías de una ceremonia con sus resueltos, y los ids de una o varias ediciones (nominados o ganadores)
- [ ] 1.2 `services/games/list-sources.ts`: listas oficiales publicadas de un tipo con 4 o más ítems, y los ids de una lista
- [ ] 1.3 `resolveEntrants` y `GameEntrantsRequestSchema` con las dos formas nuevas
- [ ] 1.4 Rutas `GET /api/me/game-sources/awards` y `/lists`; esquemas, cliente de API y contratos (`api:contracts`)

## 2. Interfaz

- [ ] 2.1 `BracketCreateForm`: fuentes «Un premio» y «Una lista oficial» (también en torneo oficial) con sus selectores
- [ ] 2.2 El tipo y el nombre propuesto salen de la fuente; los participantes quedan editables

## 3. Docs y páginas informativas

- [ ] 3.1 `docs/05-features/tournaments.md`, `docs/04-api/contracts.md`, ADR si corresponde
- [ ] 3.2 Ayuda (es/en) y fecha; `pnpm run i18n:client-messages`

## 4. Pruebas y verificación

- [ ] 4.1 Tests de servicio, rutas y componente
- [ ] 4.2 Smoke: nominados, ganadores y lista oficial con sus mínimos y su orden
- [ ] 4.3 `pnpm run verify`, E2E y recorrido en el navegador
