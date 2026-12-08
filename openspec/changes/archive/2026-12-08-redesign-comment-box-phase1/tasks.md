## 1. Avatar del autor en la API

- [x] 1.1 `src/services/social.ts`: sumar `avatarImageId` a la selección del autor en `listComments`, `listReplies`, `getRootComment`, `createComment`, `createReply` y `updateComment`; resolver las direcciones con una sola llamada a `resolveImageUrls` por página y devolver `user.avatarUrl` desde `serializeComment` (`null` para una cuenta desactivada)
- [x] 1.2 `CommentSchema` (`src/lib/api/schemas.ts`): `user.avatarUrl: z.string().nullable().default(null)`
- [x] 1.3 Tests de servicio: `avatarUrl` con y sin foto, `null` para cuenta desactivada, una sola resolución de avatares por página (contador de consultas o espía sobre `resolveImageUrls`)

## 2. Acciones de moderación separables

- [x] 2.1 `ContentActions`: separar `ContentActionItems` (ítems para un menú: Reportar, Bloquear a @usuario, Suspender a @usuario; Bloquear con `ConfirmDialog` en lugar de `window.confirm`) y `ContentActionPanel` (formularios de reporte y suspensión con sus estados enviado/error, foco en el primer campo al abrir, `onClose` para devolver el foco)
- [x] 2.2 `ContentActions` queda como envoltorio que compone ambas piezas con la presentación actual para `ReviewArticle`; sus tests existentes pasan sin cambios

## 3. Fila de comentario

- [x] 3.1 `CommentRow` (cliente): rejilla avatar | contenido, sin tarjeta, línea fina entre filas; `UserAvatar` 36 px (raíz) / 28 px (respuesta), avatar neutro y «Cuenta desactivada» sin enlace para cuentas desactivadas
- [x] 3.2 Línea de autoría: nombre en `UserHoverCard` enlazado al perfil, «Tú» en lo propio, `CommentTopicLabel` si `showTopic`, `RelativeDate` con `<time>` y fecha completa
- [x] 3.3 Fila de acciones única: `CommentLikeButton`, «Responder»/«N respuestas» (raíz de artista; sin sesión solo con respuestas), `ShareCommentButton` en variante de texto (raíz, autor activo) y `RowMenu` «Más acciones» con los ítems por rol del diseño (D3); 44 px con `pointer: coarse`
- [x] 3.4 Edición en la fila: campo enfocado con el cursor al final, «Guardar»/«Cancelar», `Escape` cancela, foco de vuelta a «⋯»; acciones ocultas mientras se edita
- [x] 3.5 Borrar con `ConfirmDialog` (`danger`); al confirmar, foco a la fila siguiente o al encabezado; al cancelar, a «⋯»
- [x] 3.6 Panel de reporte/suspensión bajo el cuerpo al elegirlo en el menú; Bloquear quita los comentarios del autor como hoy (`onBlocked`)
- [x] 3.7 `errorCode` propio de la fila (`role="alert"`) para editar, borrar, reportar, bloquear y suspender

## 4. Lista e hilo

- [x] 4.1 `Comments`: pintar `CommentRow` en lugar del `<li>` actual; conservar `id="comment-<id>"`, `scroll-mt-20`, `?thread=`, filtro, paginación y formulario sin cambios; el `errorCode` de la sección queda para crear, filtrar y paginar; quitar `window.confirm`
- [x] 4.2 `CommentThread`: el disparador pasa a la acción «Responder» de la fila (estado abierto controlado desde `CommentRow`, `aria-expanded`); respuestas con `CommentRow variant="reply"` y sangría mínima; con sesión, «Responder» enfoca el campo de respuesta
- [x] 4.3 Textos nuevos en `messages/{es,en}/catalog.json` (`social.*`: «Tú», «Más acciones», «Responder», «{count} respuestas» con plural, «Bloquear a @{username}», «Suspender a @{username}», título y botón del diálogo de borrado), en tuteo y en ambos idiomas; quitar claves sin uso
- [x] 4.4 Tests de `CommentRow`/`Comments`/`CommentThread`: ítems de «⋯» por rol (anónimo, propio, ajeno, moderador, autor desactivado), fecha en `<time>`, «Tú», borrar con confirmar/cancelar y foco, error en la fila, editar con `Escape`, «Responder» sin sesión solo con respuestas, `?thread=` sigue abriendo y desplazando

## 5. Documentación

- [x] 5.1 `docs/05-features/ratings-and-reviews.md`, sección Comentarios: presentación de la fila, acciones en «⋯», confirmación, y el plan en tres fases con lo pendiente (formulario, invitación, estado vacío; conteos, orden, Comunidad, valoración del autor)
- [x] 5.2 `docs/04-api/contracts.md`: `user.avatarUrl` en los comentarios de `GET/POST /api/catalog/{target}/{id}/comments`, del hilo, de la raíz y de `PATCH`
- [x] 5.3 `pnpm run i18n:client-messages` y revisar el diff de `src/i18n/client-messages.json`

## 6. Verificación

- [x] 6.1 `pnpm run typecheck && pnpm run lint && pnpm run test && pnpm run build` y `pnpm run verify`
- [x] 6.2 Revisar en el navegador sin sesión y con sesión (propio, ajeno) artista con hilo, álbum y canción a 1440, 1024, 820 y 390 px: sin desbordamiento horizontal, menú «⋯» con teclado y `Escape`, borrar con diálogo, editar, reportar desde el menú, hilo desplegado
- [x] 6.3 Borrar los comentarios, reportes y cuentas de prueba creados para la verificación
