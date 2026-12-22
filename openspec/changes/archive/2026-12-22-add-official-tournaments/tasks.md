## 1. Servidor

- [x] 1.1 `services/laminas/official.ts`: cuenta curadora, `actingBracketOwner`, `createOfficialBracket`, `publish`/`withdraw`, listado para `/admin`
- [x] 1.2 `BracketDetail.official`; listado y página del torneo con `official`
- [x] 1.3 Rutas: `POST /api/me/cards` con `official`, `[id]` (GET/PATCH), `seeds`, `participants` con el dueño que actúa; publicar y retirar en `/api/admin/editorial/tournaments/[id]/…`
- [x] 1.4 `listEditorialLists` solo `kind = 'standard'`
- [x] 1.5 Esquemas, cliente de API y contratos (`api:contracts`)

## 2. Interfaz

- [x] 2.1 `BracketCreateForm`: opción «Publicar como» solo con permiso
- [x] 2.2 `BracketWorkspace`: cuadro oficial sin «Empezar torneo», con estado, Publicar y Retirar
- [x] 2.3 Insignia «Oficial» en tarjetas y en la página del torneo
- [x] 2.4 `/admin`: lista de torneos oficiales

## 3. Docs y páginas informativas

- [x] 3.1 `docs/05-features/tournaments.md`, `docs/04-api/contracts.md`, ADR si corresponde
- [x] 3.2 Ayuda (es/en) y fecha; `pnpm run i18n:client-messages`

## 4. Pruebas y verificación

- [x] 4.1 Tests de servicio, rutas, componentes y guardas de permiso
- [x] 4.2 Smoke: crear, gestionar, publicar, jugar con «Arma la tuya», retirar
- [x] 4.3 `pnpm run verify` y E2E (el recorrido manual en el navegador no se hizo: lo cubren los tests de componente y los E2E)
