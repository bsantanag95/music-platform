## 1. Servidor

- [ ] 1.1 `LAMINA_HAS_CONTENT`: un cuadro exige elección de la final (`CASE` sobre `lamina_format`, de `BRACKET_FORMATS`)
- [ ] 1.2 `listEventFeedQuery` trae el título del campeón; `listEventFeedEntry` devuelve `event: "completed"` y `list.champion`
- [ ] 1.3 Esquema zod (`FeedListEventSchema`) y tipos

## 2. Cliente y textos

- [ ] 2.1 `FeedActivityList`: texto «Coronó a X campeón de un cuadro» (propio y de seguidos), es/en
- [ ] 2.2 `pnpm run i18n:client-messages` y `pnpm run api:contracts` si cambian

## 3. Docs y páginas informativas

- [ ] 3.1 `docs/04-api/contracts.md`, `docs/05-features/tournaments.md` (qué dice la actividad y por qué el diario no)
- [ ] 3.2 Ayuda (es/en) y fecha en `src/lib/info-pages.ts`

## 4. Pruebas y verificación

- [ ] 4.1 Tests: consulta (con y sin campeón, grupos, volver a empezar), mapeo, componente, esquema
- [ ] 4.2 Smoke tests que listan cuadros en la actividad contra la BD de scratch
- [ ] 4.3 `pnpm run verify` y recorrido en el navegador
