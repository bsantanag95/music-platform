## 1. Datos

- [x] 1.1 Migración `0120` con `tournament.instrument` y sus dos `CHECK`; espejo en `schema.ts` y `sql-model.md`; aplicarla en la base de scratch
- [x] 1.2 Lista de instrumentos y tabla de equivalencias de MusicBrainz en un módulo puro, con tests (`bassoon`, `bass trombone`, coros, nombre desconocido)
- [x] 1.3 ADR con las decisiones 1, 2 y 7 del diseño

## 2. Sugerencias y bandas

- [x] 2.1 Servicio de sugerencias por instrumento, paginado y ordenado, con tests; medir con `EXPLAIN ANALYZE`
- [x] 2.2 Lectura en lote de hasta dos bandas por músico e instrumento
- [x] 2.3 `GET /api/catalog/musicians` con esquema, contrato y `docs/04-api/contracts.md`

## 3. Cuadros y torneos

- [x] 3.1 `instrument` en la creación: obligatorio para músicos, rechazado en discos y canciones; validar que no haya grupos ni «varios artistas»
- [x] 3.2 Siembra por orden elegido, sin `score` en el detalle, y «No conozco a ninguno» por siembra
- [x] 3.3 `instrument` y bandas en el detalle del cuadro, la invitación y la página del torneo; «Arma la tuya» conserva el instrumento
- [x] 3.3b El cuadro de la comunidad no desempata por nota media de artista
- [x] 3.4 Ficha y foto de los participantes en segundo plano con `scheduleBackground`
- [x] 3.5 Tests de servicio y de rutas; caso nuevo en el smoke test de cuadros, contra la base de scratch

## 4. Armar y jugar

- [x] 4.1 `BracketCreateForm`: «Músicos», instrumento, sugerencias con bandas y buscador; conservar lo elegido al cambiar de instrumento
- [x] 4.2 Caras del cuadro y del juego con las bandas; sin «Resolver por mis notas»; teclado y lector de pantalla
- [x] 4.3 Título sugerido y textos por instrumento en es y en; `pnpm run i18n:client-messages`

## 5. Donde se ve el torneo

- [x] 5.1 Página del torneo y cuadro público: descripción con el instrumento y bandas de los participantes
- [x] 5.2 Lista de Torneos: filas y filtro «Músicos», también sin JavaScript
- [x] 5.3 Palmarés, Juegos y perfil con el instrumento (Actividad solo muestra el título de un cuadro, sin tipo: no cambia)
- [x] 5.4 Imagen del enlace, Publicación, Historia y video con el instrumento

## 6. Documentación y verificación

- [x] 6.1 `tournaments.md`, `feature-map.md`, `business-rules.md` y la Ayuda en es y en, con su fecha en `info-pages.ts`
- [x] 6.2 E2E: armar un cuadro de guitarristas con una sugerencia y una búsqueda, y jugarlo hasta el campeón
- [x] 6.3 `pnpm run api:contracts`, `pnpm run verify -- --full`, smoke tests relevantes y E2E
- [x] 6.4 Recorrido en el navegador a 1280 y 390 px, en español y en inglés
