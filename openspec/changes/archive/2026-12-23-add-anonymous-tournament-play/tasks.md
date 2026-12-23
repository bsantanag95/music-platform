## 1. Servidor

- [x] 1.1 `playTournament` acepta `picks` por participante y las aplica con las reglas de `setBracketPicks`; `picksDropped` si no encajan.
- [x] 1.2 Ruta `POST /api/tournaments/[id]/play` y esquema zod; `pnpm run api:contracts`; `docs/04-api/contracts.md`.

## 2. Intención

- [x] 2.1 Intención `tournament` (`torneo=<uuid>`) en `src/lib/laminas/intent.ts` (parseo, normalizado, destino `?guardar=1`) y en el flujo de Google.

## 3. Cliente

- [x] 3.1 Copia local por torneo (`tournament-play:<id>`, versión, 30 días) con funciones puras y tests.
- [x] 3.2 `useLocalBracketGame` con la forma de `BracketGame`; `BracketPlay` sin cambios de comportamiento.
- [x] 3.3 Página del torneo: «Jugar» / «Seguir jugando» / «Guarda tu cuadro» sin sesión; guardado con `?guardar=1` y avisos.
- [x] 3.4 Textos ES/EN; `pnpm run i18n:client-messages`.

## 4. Docs y páginas informativas

- [x] 4.1 `/cookies` (almacenamiento local) y Ayuda en ES/EN + fechas en `src/lib/info-pages.ts`.
- [x] 4.2 `docs/05-features/tournaments.md` y feature map.

## 5. Verificación

- [x] 5.1 Tests de la copia local, del juego local, de la página y de la ruta; smoke `tournaments` con `picks`.
- [x] 5.2 E2E: jugar sin cuenta, registrarse, ver el cuadro guardado con sus elecciones.
- [x] 5.3 `pnpm run verify`, `vitest run src/test src/i18n scripts`, E2E completo, recorrido en el navegador.
