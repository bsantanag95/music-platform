## 1. Servicio

- [ ] 1.1 `OFFICIAL_FEATURED_DAYS = 30` en `src/lib/brackets/featured.ts`.
- [ ] 1.2 `getFeaturedOfficial(viewerId)` en `src/services/play/play.ts`: oficial con `hasPage()`, última acción `publish` de menos de 30 días, sin cuadro de quien mira; el más reciente primero.
- [ ] 1.3 `getHomePlay` devuelve `official`; `getFeaturedSlot` lo prioriza sobre el cuadro habitual; la lista de la portada no lo repite.

## 2. Interfaz y textos

- [ ] 2.1 Tarjeta del torneo oficial en `PlayTiles.tsx` y bloque en `HomePlay.tsx` (la sección no se omite si hay oficial).
- [ ] 2.2 Textos `duels.play.*` en es y en; `pnpm run i18n:client-messages`.

## 3. Pruebas y documentación

- [ ] 3.1 Tests del servicio y de `HomePlay`; smoke `official-tournaments` ampliado (publicado reciente, vencido, retirado, ya jugado, orden).
- [ ] 3.2 `docs/05-features/home.md`, `docs/05-features/tournaments.md`, Ayuda es/en y fecha/comentario en `src/lib/info-pages.ts`.
- [ ] 3.3 `pnpm run verify` con smokes, E2E y recorrido en el navegador.
