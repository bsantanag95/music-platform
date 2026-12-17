## 1. Datos y reglas

- [x] 1.1 Migración (siguiente número libre) con `listen_link`, sus `CHECK`, el índice único parcial y `content_report.listen_link_id`; espejo en `schema.ts` y `sql-model.md`; aplicarla en la base de scratch
- [x] 1.2 `src/lib/listen-links.ts`: reconocer direcciones, qué vale por tipo, construir enlaces y búsquedas; tests, también de propiedades (nunca sale un destino fuera de los dos servicios)
- [x] 1.3 ADR con las decisiones 1, 2 y 3 del diseño

## 2. Servicio y API

- [x] 2.1 `src/services/listen-links/`: lectura en lote, poner, cambiar y quitar, con dueño, participación y suspensión; tests
- [x] 2.2 `GET` y `PUT /api/listen-links` con esquemas, límite de uso y errores; `contracts.md`, `errors.md` y `pnpm run api:contracts`
- [x] 2.3 `listen` en el detalle del cuadro, los lados de un duelo (liga y en vivo, no los directos) y los cruces en vivo; sin N+1

## 3. Escuchar

- [x] 3.1 Menú «Escuchar» compartido: teclado, foco, lector de pantalla y cierre al tocar fuera
- [x] 3.2 En `DuelCard` (página, portada e Inicio), junto a «No conozco a ninguno»
- [x] 3.3 En `BracketPlay`: flechas y Escape sin votar ni salir
- [x] 3.4 En `LiveMatchCard`
- [x] 3.5 Tests de componente: escuchar nunca vota, en las tres tarjetas

## 4. Enlaces del creador

- [x] 4.1 Editor compartido con el conteo, guardado por fila, errores que conservan lo escrito y aviso de retirado
- [x] 4.2 En las páginas del cuadro propio, la liga y el torneo en vivo, solo para su creador

## 5. Moderación

- [x] 5.1 Reportar desde el menú; el enlace en la cola con participante, torneo y dirección
- [x] 5.2 Retirar y restaurar con registro; rechazar un contenido retirado; tests

## 6. Textos, documentación y verificación

- [x] 6.1 Textos en es y en; `pnpm run i18n:client-messages`
- [x] 6.2 Ayuda, Directrices, Términos y Privacidad en los dos idiomas, con su fecha en `info-pages.ts`
- [x] 6.3 `tournaments.md`, `feature-map.md` y `business-rules.md`
- [x] 6.4 Smoke test nuevo con `runSmoke` (cuadro, «Arma la tuya», liga con segunda temporada, en vivo, retirar), agregado a `ci-list.ts` y a `smoke-tests.md`; contra la base de scratch
- [x] 6.5 E2E: el creador pone un enlace, otra cuenta lo ve en el menú y votar sigue funcionando
- [x] 6.6 `pnpm run verify -- --full`, smoke tests relevantes y E2E
- [x] 6.7 Recorrido en el navegador a 1280 y 390 px, en español y en inglés
