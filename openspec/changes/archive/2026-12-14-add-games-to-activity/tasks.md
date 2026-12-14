## 1. Contrato

- [x] 1.1 `src/lib/api/schemas/feed.ts`: `list.laminaKind`, entrada `game`, `game` en `FEED_KINDS`, `list` en `COMMUNITY_ACTIVITY_KINDS`, y `list` y `game` en el rastro propio
- [x] 1.2 Regenerar `pnpm run api:contracts` y actualizar fixtures

## 2. Servicios

- [x] 2.1 Extraer la condición «la Lámina tiene algo que mostrar» y usarla en las tres lecturas
- [x] 2.2 `listFeed`: fuente `game` (torneos en vivo y ligas) y `laminaKind`
- [x] 2.3 `listCommunityActivity`: fuente de Láminas públicas y parámetro de tipos
- [x] 2.4 `listMyRecentActivity`: listas, Láminas, torneos en vivo y ligas propios, y parámetro de tipos
- [x] 2.5 Inicio (con y sin sesión) pide solo los tipos que ya muestra
- [x] 2.6 Revisar lo demás que consume `listFeed` (tarjetas de Inicio, agrupación en corridas) con el tipo `game`

## 3. Interfaz

- [x] 3.1 `FeedActivityList`: entrada `game`, textos por tipo de Lámina, forma propia («Armó…») y audiencia en «Tú»
- [x] 3.2 Chips «Tier lists y tops» en Recientes y «Torneos» en Siguiendo y `/me/feed`
- [x] 3.3 Mensajes es/en y `pnpm run i18n:client-messages`

## 4. Pruebas

- [x] 4.1 Tests de servicios: visibilidad, cursor con las fuentes nuevas, filtros y rutas con `kind` válido e inválido
- [x] 4.2 Test de Inicio: diez Láminas recientes no convierten la cuenta en nueva
- [x] 4.3 Tests de componentes: textos, enlaces, audiencia y chips
- [x] 4.4 Ampliar `smoke-test-community-activity.ts`: pública, de seguidores, privada, oculta, bloqueo, torneo en vivo y liga
- [x] 4.5 `EXPLAIN` de las consultas nuevas en scratch y sin avisos de N+1

## 5. Documentación

- [x] 5.1 `contracts.md`, `activity-feed.md`, `home.md`, `sharing.md` (quitar el pendiente) y `tournaments.md`
- [x] 5.2 Feature map y su E2E si cubre `/activity`
- [x] 5.3 Ayuda y Privacidad es/en: qué se anuncia y a quién; fecha en `info-pages.ts`

## 6. Cierre

- [ ] 6.1 Recorrido en el navegador a 1280, 768 y 390 px, es/en
- [x] 6.2 `pnpm run verify -- --full` con los smokes `community-activity`, `social`, `play` y `my-games`
