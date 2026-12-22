## 1. Servidor

- [ ] 1.1 `services/laminas/official.ts`: cuenta curadora, `actingBracketOwner`, `createOfficialBracket`, `publish`/`withdraw`, listado para `/admin`
- [ ] 1.2 `BracketDetail.official`; listado y página del torneo con `official`
- [ ] 1.3 Rutas: `POST /api/me/cards` con `official`, `[id]` (GET/PATCH), `seeds`, `participants` con el dueño que actúa; publicar y retirar en `/api/admin/editorial/tournaments/[id]/…`
- [ ] 1.4 `listEditorialLists` solo `kind = 'standard'`
- [ ] 1.5 Esquemas, cliente de API y contratos (`api:contracts`)

## 2. Interfaz

- [ ] 2.1 `BracketCreateForm`: opción «Publicar como» solo con permiso
- [ ] 2.2 `BracketWorkspace`: cuadro oficial sin «Empezar torneo», con estado, Publicar y Retirar
- [ ] 2.3 Insignia «Oficial» en tarjetas y en la página del torneo
- [ ] 2.4 `/admin`: lista de torneos oficiales

## 3. Docs y páginas informativas

- [ ] 3.1 `docs/05-features/tournaments.md`, `docs/04-api/contracts.md`, ADR si corresponde
- [ ] 3.2 Ayuda (es/en) y fecha; `pnpm run i18n:client-messages`

## 4. Pruebas y verificación

- [ ] 4.1 Tests de servicio, rutas, componentes y guardas de permiso
- [ ] 4.2 Smoke: crear, gestionar, publicar, jugar con «Arma la tuya», retirar
- [ ] 4.3 `pnpm run verify` y recorrido en el navegador
