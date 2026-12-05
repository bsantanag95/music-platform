## 1. Favoritos al instante (paso 1)

- [x] 1.1 Confirmar que `POST /api/me/favorites` sin audiencia resuelve la audiencia por defecto con `resolveNewContentAudience` (igual que `seedFavoriteAlbums`); si no, alinearlo con test del servicio
- [x] 1.2 `AlbumIdentityPicker`: elegir crea el favorito (`toggleFavorite`; si responde `null`, volver a llamar y marcar `preexisting`); `inFlight` contra el doble clic; error visible sin listar la elección
- [x] 1.3 «Quitar»: `removeFavorite` solo si no es preexistente; las preexistentes solo salen de la selección
- [x] 1.4 `isPickedAlbum` acepta `preexisting` opcional (valor antiguo = aún no creado); `finish()` sigue enviando los ids a `POST /api/me/onboarding`
- [x] 1.5 Tests: elegir crea, quitar borra, preexistente no se borra, doble clic = 1 solicitud, fallo no lista, valor antiguo de `sessionStorage`

## 2. Vuelta a la bienvenida

- [x] 2.1 `SignedInHero`: con actividad y `onboardingPending`, línea en prosa bajo la ayuda del campo con enlace a `/welcome` (mensajes `es`/`en` en `home.json`)
- [x] 2.2 `resolveOrCreateOAuthUser` informa si creó la cuenta; el callback de Google usa `/welcome` solo en ese caso (sin intención de Lámina o discografía)
- [x] 2.3 Tests de `SignedInHero` (sin actividad / con actividad, pendiente / cerrado) y de la decisión de destino del callback
- [x] 2.4 `scripts/smoke-test-google-oauth.ts`: alta nueva → `/welcome`; identidad existente con `onboarded_at` nula → Inicio (contra BD de scratch)

## 3. Categoría en las sugerencias

- [x] 3.1 `GET /api/search/suggest`: `category` opcional solo con `type=album` (otro valor o tipo → `400 VALIDATION_ERROR`); `suggest()` filtra por categoría
- [x] 3.2 Las sugerencias de álbum incluyen `category` (servicio, `SearchSuggestionsResponseSchema`)
- [x] 3.3 `getSearchSuggestions` acepta `category`; `useTargetSearch` la pasa a la fase local y usa la categoría local para rotular
- [x] 3.4 Tests de la ruta (filtro, 400) y de `useTargetSearch` (la fase local recibe la categoría); `docs/04-api/contracts.md`

## 4. Buscadores: texto y foco

- [x] 4.1 `ArtistFollowPicker` y `WantToListenPicker`: vaciar el campo tras el guardado solo si su texto no cambió desde el clic
- [x] 4.2 `NowPlayingPicker`: `inputRef` y foco al campo tras registrar
- [x] 4.3 `AlbumIdentityPicker`: al llegar a 6, foco al aviso del tope (`tabIndex={-1}`); al quitar desde el tope, foco al campo tras el render
- [x] 4.4 `WelcomeFlow`: al cambiar de paso, foco al título del paso nuevo
- [x] 4.5 Tests de cada caso (incluido escribir durante un seguimiento lento)

## 5. Hidratación y Pendientes

- [x] 5.1 `useSessionState` devuelve `hydrated`; tests del hook
- [x] 5.2 `WelcomeFlow`: marcador de posición de alto estable con `aria-busy` hasta leer el paso guardado; test de que no se pinta el paso 1 antes
- [x] 5.3 `WantToListenPicker` recibe los ids del paso 1 y muestra «Ya es favorito» sin acción; test

## 6. Textos y documentación

- [x] 6.1 `onboarding.json` (`es`/`en`): consigna del paso 1 sin «entre 3 y 5» repetido y con el tope de 6; textos nuevos de esta fase
- [x] 6.2 Comentarios desactualizados (`welcome/page.tsx` «tres pasos», «TwoDoorOnboarding» en `AlbumIdentityPicker`)
- [x] 6.3 `docs/05-features/onboarding.md`: favoritos al instante, enlace con actividad, Google tras el alta, foco, hidratación, salida actualizada a cuatro pasos, «Todos» en la nota de audiencia; `docs/02-architecture/auth.md` (destino tras Google); además `/cookies` (`legal.json › storage`, ambos idiomas, fecha 2026-12-01): el progreso de la bienvenida en `sessionStorage` no estaba documentado (R08)
- [x] 6.4 `pnpm run i18n:client-messages`

## 7. Verificación

- [x] 7.1 `pnpm run typecheck && pnpm run lint && pnpm test` y `pnpm run build`
- [x] 7.2 `pnpm run verify`
- [x] 7.3 Recorrido en el navegador con una cuenta nueva en la BD de scratch: elegir y cerrar la pestaña (favoritos en la base), salir a Inicio tras registrar una escucha (enlace visible), escribir durante un seguimiento, tope de 6 con teclado, recargar en el paso 4 (sin salto), «toto» en el paso 1 (sin recopilaciones), 1280 px (sin cambio visual: 375 px no se recorrió de nuevo)
