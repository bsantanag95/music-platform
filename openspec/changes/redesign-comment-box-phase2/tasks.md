## 1. Intención de comentar tras autenticarse

- [x] 1.1 Sumar a `BuildIntent` (`src/lib/laminas/intent.ts`) la forma `{ kind: "comment", target: "artist" | "album" | "song", id }`
      con el parámetro `comentar=<tipo>:<uuid>`: `parseBuildIntent`, `normalizeBuildIntent`, `buildIntentQuery`,
      `buildIntentAuthHref` y `buildIntentDestination` (`/<tipo>/<id>#comentar`), con la menor prioridad.
- [x] 1.2 Comprobar que login, registro, `AuthForm`, `LoginPanel`, `SocialSignIn`, las rutas de Google y `oauth-flow.ts` la
      conservan sin cambios propios; ajustar donde se enumeren los parámetros a mano.
- [x] 1.3 Tests: parseo válido, tipo desconocido, id inválido o con ruta, prioridad frente a lámina/discografía/año, destino con
      `#comentar`, ida y vuelta por Google.
- [x] 1.4 ADR 0076 (intención de comentar; amplía 0055) y `docs/02-architecture/auth.md` / `sharing.md` donde se listan las intenciones.

## 2. Datos de la página

- [x] 2.1 `getSessionAvatarUrl` cacheado con `cache()` y usado por `src/app/[locale]/layout.tsx` y las tres páginas.
- [x] 2.2 `Comments` recibe `targetName` y `viewer` (`{ username, name, avatarUrl }`) desde artista, álbum y canción.

## 3. Formulario

- [x] 3.1 `CommentComposer` (`src/components/social/`): plegado con `aria-expanded`, pregunta por página, área que crece de 3 a 12
      líneas, contador `n / 5000` destacado desde 4500 y anunciado solo en 4500 y 5000, enlace a Directrices, Cancelar/Escape con
      `ConfirmDialog` si hay texto, `Ctrl/⌘+Enter`, error dentro del formulario, estado «Comentario publicado» y foco en la fila nueva.
- [x] 3.2 Pastillas de tema en artista como `radiogroup` con `tabIndex` itinerante y flechas; tema inicial `general`, chip activo o atajo.
- [x] 3.3 Abrir y enfocar el formulario al cargar con `#comentar` y limpiar el fragmento con `history.replaceState`.

## 4. Invitación y estado vacío

- [x] 4.1 `CommentsInvite`: «Únete a la conversación» con «Iniciar sesión» y «Crear cuenta» (con la intención), dos columnas desde `sm`;
      variante sin comentarios que reemplaza el estado vacío. Quitar la línea anónima anterior y el enlace `/auth/login` suelto.
- [x] 4.2 Estado vacío con sesión: título y línea de invitación; en artista, los cuatro temas con su descripción como atajos.
- [x] 4.3 Ocultar los chips de tema con «Todos» activo y sin comentarios; el estado vacío por tema sigue igual.

## 5. Textos

- [x] 5.1 Claves es/en en `catalog.social`: `composerPrompt.{artist,album,song}`, fallback, contador, Directrices, Cancelar,
      confirmación de descarte, estado publicado, invitación, estado vacío y descripciones de tema; quitar las que queden sin uso.
- [x] 5.2 `pnpm run i18n:client-messages`.
- [x] 5.3 Revisar la Ayuda (`messages/{es,en}/info.json`) si describe cómo comentar; actualizar ambos idiomas y la fecha en `INFO_PAGES`.

## 6. Tests y documentación

- [x] 6.1 Tests de `CommentComposer` (plegado/abierto, deshabilitado vacío, `Ctrl+Enter`, contador, cancelar con texto, error,
      foco tras publicar), de las pastillas (flechas) y de `CommentsInvite` (con y sin comentarios, hrefs con la intención).
- [x] 6.2 Ajustar los tests existentes de `Comments` y de las páginas que buscan el formulario o la línea anónima.
- [x] 6.3 E2E: si el flujo de comentar está en `docs/05-features/feature-map.md`, actualizar el mapa y su test.
- [x] 6.4 `docs/05-features/ratings-and-reviews.md` (o el documento de comentarios) con el formulario, la invitación y el estado vacío.

## 7. Verificación y cierre

- [x] 7.1 `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run build`.
- [x] 7.2 Recorrido en el navegador a 1440 y 390 px en artista, álbum y canción: con sesión (abrir, pastillas, contador, cancelar,
      publicar, `#comentar`) y sin sesión (invitación con y sin comentarios, login con la intención vuelve con el formulario abierto).
- [x] 7.3 Borrar los comentarios de prueba de la BD de scratch.
- [x] 7.4 `pnpm run verify` sobre el árbol final y sellar con el trailer que proponga `seal.ts --suggest`.
