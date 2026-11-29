## 1. Bloques intercalados

- [x] 1.1 `FeedActivityList`: prop `interludes` (`after`, `node`, `key`); `li role="presentation" lg:hidden` después de la fila `after` (sin contar encabezados de fecha) o al final si hay menos filas
- [x] 1.2 `CommunityActivitySection` y `ActivityTabs` reenvían `interludes`; con el panel vacío o el filtro sin resultados, los bloques van debajo del estado vacío (`lg:hidden`)
- [x] 1.3 Tests: posición tras la cuarta fila, al final con menos filas, sin contar encabezados de fecha; sin `interludes`, igual que hoy

## 2. Módulos

- [x] 2.1 `ConversationStrip` (server): tira horizontal de carátulas con título y artista, cifra solo desde 5
- [x] 2.2 `JoinInvite` (server) con variantes `rail` (título, tres beneficios, botón) y `compact`; mensajes `joinBenefits.*` y `joinTitle` nuevo (es/en)
- [x] 2.3 `ActivityContextRail`: usa `JoinInvite variant="rail"`; con `inlineBelowLg`, conversación e invitación sin sesión `hidden lg:block`; la página oculta el contenedor del riel por debajo de `lg` si no le queda nada visible
- [x] 2.4 `page.tsx`: arma `interludes` (tira tras 4 filas si hay conversaciones; invitación compacta tras 8 sin sesión) y los pasa al feed
- [x] 2.5 Tests: tira con y sin cifra, invitación con beneficios, clases por debajo de `lg`, la página pasa los bloques solo cuando corresponde

## 3. Documentación y verificación

- [x] 3.1 `pnpm run i18n:client-messages`; `docs/05-features/activity-feed.md` (contexto en el feed, beneficios, sin avatares)
- [x] 3.2 `pnpm run verify` y `pnpm run build`
- [x] 3.3 Verificación en el navegador a 1440, 1024 y 390 px sin sesión: tira e invitación dentro del feed en el teléfono, solo en el riel en escritorio, sin desbordes (la base local no tiene conversaciones de la semana: la tira, por tests)
