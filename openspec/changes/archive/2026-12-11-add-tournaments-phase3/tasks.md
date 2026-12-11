## 1. Servicios

- [x] 1.1 ~~`src/services/play/hub.ts`~~ `src/services/play/play.ts`: torneos con página, tier lists y Tops públicos; duelos populares
      (7 días + de siempre) en `duels.ts` (`listPopularDuels`)
- [x] 1.2 En el mismo `play.ts`: duelo destacado; "Para jugar" (duelos sin voto, cuadros de seguidos)

## 2. Interfaz

- [x] 2.1 Página `/<locale>/play` con sus estantes, accesos de creación y estado vacío; metadatos («Enfrenta dos» lleva a la búsqueda,
      design D4b)
- [x] 2.2 Enlace "Jugar" en la barra general del header
- [x] 2.3 Duelo destacado en Inicio sin sesión; "Para jugar" en Inicio con sesión
- [x] 2.4 Mensajes es/en (en `duels.play`, sin namespace nuevo); `pnpm run i18n:client-messages`

## 3. Compartir

- [x] 3.1 Cargador `duel` con `ref <id>.<lado>`: lado elegido, título "Mi voto", formatos Historia, Publicación y Enlace
- [x] 3.2 `DuelFrame` con lienzo Publicación y lado elegido destacado; tests de render
- [x] 3.3 "Compartir mi voto" en `DuelCard` tras votar (hoja diferida)

## 4. Docs y páginas informativas

- [x] 4.1 `tournaments.md` (fase 3, T9), `sharing.md`, `home.md`
- [x] 4.2 Ayuda y Privacidad (es/en), fecha en `INFO_PAGES`

## 5. Verificación

- [x] 5.1 Tests de servicios y componentes; smoke `smoke-test-play.ts` contra scratch, en `ci-list.ts` y `smoke-tests.md`
- [ ] 5.2 E2E: el hub "Jugar" y el duelo destacado de Inicio; `feature-map.md`
- [ ] 5.3 `pnpm run verify -- --full`
