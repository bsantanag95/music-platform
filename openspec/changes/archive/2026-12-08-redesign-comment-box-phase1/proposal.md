## Why

La auditoría de la caja de comentarios (2026-12-08, sin sesión en Mötley Crüe, The Interview y Skies the Limit, escritorio y móvil;
mockups en `mockups/comments-2026-12/`) mostró que cada comentario carece de contexto y de jerarquía: no muestra la fecha aunque la
API ya la envía, el autor es un nombre gris pequeño sin avatar, cada comentario es una tarjeta aunque sea una línea, y con sesión un
comentario ajeno apila hasta cuatro filas de acciones (like y compartir; responder; reportar y bloquear como enlaces siempre visibles;
y, para moderadores, suspender). Borrar usa `window.confirm`, y los errores de editar o borrar aparecen arriba de la lista, lejos del
comentario. Se eligió la dirección **A · Conversación**. Esta es la Fase 1 de tres: la fila del comentario y sus acciones.

## What Changes

- Los comentarios de artista, álbum y canción dejan de ser tarjetas y pasan a ser **filas separadas por una línea fina** con:
  - **Avatar** del autor (foto de perfil o iniciales; neutro y sin enlace para una cuenta desactivada).
  - Una **línea de autoría**: nombre enlazado al perfil (con la tarjeta flotante actual), «Tú» en el comentario propio, el tema en
    los comentarios de artista y la **fecha relativa** en un `<time>` con la fecha completa como título.
  - El texto del comentario en el cuerpo de lectura.
  - **Una sola fila de acciones**: like, «Responder» con el número de respuestas (solo raíces de artista), «Compartir» (solo raíces)
    y un menú **«⋯»** con el resto: «Editar» y «Borrar» en lo propio; «Reportar» y «Bloquear a @usuario» en lo ajeno con sesión;
    «Suspender» además para moderadores. Sin sesión no hay «⋯».
- **Borrar** pide confirmación con el diálogo del sitio (`ConfirmDialog`, acción peligrosa) en lugar de `window.confirm`.
- Los **errores** de editar, borrar, reportar o bloquear se muestran en la fila del comentario afectado.
- Las **respuestas** de un hilo usan la misma fila en tamaño compacto (avatar pequeño, fecha) con sangría mínima; el campo para
  responder queda al final del hilo como hoy.
- Con puntero grueso, las acciones de la fila y el disparador de «⋯» miden al menos 44 px de alto.
- **API (aditivo):** cada comentario del listado, del hilo y de la raíz trae `user.avatarUrl` (`string | null`), resuelto en un lote
  por página.
- Sin cambios en el formulario, la invitación sin sesión, el estado vacío, los chips de tema ni el orden (Fases 2 y 3).

## Capabilities

### New Capabilities

- `comment-box`: la presentación común de la sección de comentarios de artista, álbum y canción (fila de comentario, acciones,
  confirmación de borrado, errores en la fila, respuestas compactas). En las fases 2 y 3 sumará el formulario, la invitación, el
  estado vacío, los conteos y el orden.

### Modified Capabilities

- `content-moderation`: reportar, bloquear y suspender se abren desde el menú «⋯» del comentario en lugar de enlaces siempre
  visibles; las reglas de quién ve qué no cambian.
- `comment-replies`: la interfaz del hilo muestra el número de respuestas en la acción «Responder» de la fila y las respuestas con
  avatar y fecha.

## Impact

- **Componentes:** `Comments` (fila nueva `CommentRow`, sin tarjeta), `CommentThread` (respuestas con `CommentRow` compacto),
  `ContentActions` (variante de ítems de menú; los formularios de reporte y suspensión se abren bajo la fila), `CommentLikeButton`
  (tamaño táctil), `ShareCommentButton` (variante de texto), `RowMenu` (reutilizado para «⋯»), `UserAvatar`, `RelativeDate`.
- **Servicio y API:** `src/services/social.ts` (listado, hilo y raíz suman `avatarUrl` con una consulta por lote, sin N+1),
  `CommentSchema` en `src/lib/api/schemas.ts`; sin cambios de esquema ni migraciones.
- **i18n:** claves nuevas en `messages/{es,en}/catalog.json` (`social.*`: «Tú», «Más acciones», «Bloquear a …», respuestas en la
  acción, confirmación de borrado); regenerar `src/i18n/client-messages.json`.
- **Docs:** `docs/05-features/ratings-and-reviews.md` (sección Comentarios: presentación y plan en tres fases),
  `docs/04-api/contracts.md` (`user.avatarUrl` en los comentarios). La Ayuda dice «usa «Reportar»» y sigue siendo cierto (el ítem
  conserva el nombre); ninguna página legal cambia: el avatar ya es público en el perfil.
- Sin dependencias nuevas.
