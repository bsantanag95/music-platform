## Context

`Comments` (`src/components/social/Comments.tsx`) es la misma sección en las tres páginas del catálogo, siempre dentro de un
contenedor `w-full max-w-3xl`: artista (`(tabs)/layout.tsx`, con `topics` y hilos), álbum (`(tabs)/layout.tsx`) y canción
(`song/[id]/page.tsx`). Hoy cada comentario es un `<li>` con borde, `bg-ink-surface` y `p-4`; arriba, el nombre del autor en
`font-data text-xs text-paper-muted` y el tema; debajo, hasta cuatro filas: like + compartir, editar/borrar (propio),
`ContentActions` (reportar y bloquear como enlaces, suspender para moderadores) y `CommentThread` («Ver N respuestas»). Borrar llama a
`window.confirm`, y `errorCode` es uno solo para toda la sección, pintado entre el formulario y la lista. `CommentSchema` ya trae
`createdAt`, pero no se muestra, y no trae avatar.

La auditoría del 2026-12-08 comparó tres direcciones con mockups navegables en `mockups/comments-2026-12/` (A · Conversación,
B · Margen, C · Notas con contexto; resumen en `index.html`). Se eligió **A**, con dos piezas de C para la Fase 3 (la valoración del
autor junto a su nombre y el orden «Más apreciados») y las descripciones de tema de B para el estado vacío (Fase 2). Los datos reales
son escasos (como mucho 2 comentarios por entidad), así que el diseño tiene que quedar bien con 0, 1 o 2 comentarios.

## Plan en tres fases

| Fase | Cambio | Alcance |
| --- | --- | --- |
| 1 | `redesign-comment-box-phase1` (este) | Fila del comentario: sin tarjeta, avatar, línea de autoría con «Tú», tema y fecha relativa; una sola fila de acciones (like, «Responder · N», «Compartir», «⋯» con editar/borrar o reportar/bloquear/suspender); `ConfirmDialog` al borrar; errores en la fila; respuestas compactas; `user.avatarUrl` en la API. |
| 2 | `redesign-comment-box-phase2` | **Formulario**: plegado como una línea con tu avatar y una pregunta según la página («¿Qué te parece *Dr. Feelgood*?»); al enfocarlo se despliega con los temas como pastillas (`radiogroup`) en vez del `<select>`, contador desde 4500 de 5000, enlace a las Directrices, «Cancelar» y «Publicar», `Ctrl/⌘+Enter` y el error dentro del formulario; el comentario nuevo aparece arriba y se anuncia. **Invitación sin sesión**: un bloque «Únete a la conversación» con una línea de por qué, «Iniciar sesión» y «Crear cuenta», ambos con vuelta a la sección. **Estado vacío**: un titular y una línea que invitan a abrir la conversación y, en artista, los cuatro temas con su descripción (de B) como atajos que abren el formulario con ese tema. Los chips de filtro se ocultan cuando la lista no tiene comentarios. |
| 3 | `redesign-comment-box-phase3` | **API**: el listado devuelve `total` y, en artista, el conteo por tema. Encabezado «Comentarios · N»; chips con su cifra y ocultos si los comentarios caben en un solo tema. **Orden** «Recientes | Más apreciados» (likes reales, desempate por fecha). El bloque **«Comunidad»** de canción y álbum cuenta los comentarios (hoy dice «sin actividad» con un comentario publicado). **Valoración del autor** junto a su nombre en álbum y canción, solo si esa valoración ya es visible para quien mira según las reglas actuales (no expone nada nuevo); la regla exacta se confirma con el usuario al abrir la fase. Revisión final en 1440/1024/820/390. |

Cada fase se archiva, se fusiona y se publica antes de abrir la siguiente, como en los rediseños anteriores.

## Goals / Non-Goals

**Goals:**
- Que cada comentario diga quién lo escribió y cuándo, de un vistazo, en las tres páginas.
- Como mucho una fila de acciones por comentario; las acciones raras (reportar, bloquear, suspender, editar, borrar) detrás de «⋯».
- Confirmación de borrado y errores con el lenguaje del sitio y junto al comentario que falló.
- Sin consultas por comentario (el avatar se resuelve en lote), sin dependencias nuevas, sin cambios de esquema.

**Non-Goals:**
- El formulario, la invitación sin sesión y el estado vacío (Fase 2).
- Conteos en el encabezado y los chips, el orden por likes, el bloque «Comunidad» y la valoración del autor (Fase 3).
- Marca «editado»: la tabla `comment` no tiene `updated_at` y añadirlo es un cambio de esquema que nadie pidió.
- Cambiar quién puede reportar, bloquear, suspender, editar o borrar; cambiar el umbral o el anonimato de los likes.

## Decisions

### D1. `CommentRow` como componente propio, usado por raíces y respuestas
`Comments` hoy pinta cada comentario en una línea larga de JSX y `CommentThread` repite su propia fila. Se extrae `CommentRow`
(cliente) con props `comment`, `variant: "root" | "reply"`, `authenticated`, `userId`, `canModerate`, `showTopic`, y callbacks
`onEdited`, `onDeleted`, `onBlocked`; los hilos se le pasan como `children` (raíz de artista). Así raíces y respuestas comparten avatar,
autoría, acciones y errores, y `Comments` queda en estado de la lista (filtro, paginación, foco por `?thread=`). *Alternativa
descartada:* estilizar el JSX actual en el sitio; duplica la fila en `CommentThread` y deja el error global.

### D2. Fila sin tarjeta, rejilla avatar | contenido
`<li>` con `grid-cols-[auto_1fr] gap-x-3 py-4 border-b border-ink-border` (la última sin borde), avatar de 36 px en raíces y 28 px en
respuestas (`UserAvatar`, que ya cae a iniciales). La línea de autoría va en una fila `flex-wrap items-baseline gap-x-2`: nombre en
`font-display text-sm text-paper` (enlazado, dentro de `UserHoverCard`), «Tú» como etiqueta neutra en lo propio, `CommentTopicLabel`
en artista y `RelativeDate` (de `feed-row-parts`, ya con `<time dateTime>` y título absoluto) en `font-data text-xs text-paper-muted`.
Una cuenta desactivada muestra un avatar neutro sin iniciales y «Cuenta desactivada» sin enlace, como hoy. El cuerpo conserva
`whitespace-pre-wrap font-body text-paper`. Se mantienen `id="comment-<id>"` y `scroll-mt-20` para `?thread=` y las direcciones propias.

### D3. Una fila de acciones; el resto en «⋯» con `RowMenu`
Orden: like (`CommentLikeButton`, sin cambios de reglas), «Responder» (solo raíz de artista; rótulo «Responder» sin respuestas,
«3 respuestas» con ellas; despliega o pliega el hilo con `aria-expanded` y, con sesión, enfoca el campo de respuesta), «Compartir»
(solo raíz y autor activo; `ShareCommentButton` en variante de texto) y «⋯» (`RowMenu`, ya accesible: `aria-haspopup="menu"`,
`Escape` devuelve el foco, se abre hacia el lado con sitio). Contenido del menú:

| Quién mira | Ítems |
| --- | --- |
| Autor | Editar · Borrar (peligroso) |
| Con sesión, comentario ajeno | Reportar · Bloquear a @usuario |
| Moderador, comentario ajeno | Reportar · Bloquear a @usuario · Suspender a @usuario |
| Sin sesión | (sin «⋯») |

Para una cuenta desactivada se omiten Bloquear y Suspender, como hoy en `ContentActions`. Con `pointer: coarse` cada acción y el
disparador miden al menos 44 px de alto (padding vertical, no tamaño de letra). *Alternativa descartada:* dejar Reportar/Bloquear como
iconos visibles; en la auditoría eran la fila que más ruido hacía y se usan muy poco.

### D4. `ContentActions` separa disparadores de formularios
`ContentActions` hoy pinta los enlaces y, debajo, el formulario abierto. Se divide en dos: los ítems de menú (`ContentActionItems`,
que llaman a `onOpen("report" | "suspend")` y ejecutan Bloquear con su confirmación actual) y el panel (`ContentActionPanel`, el
formulario de motivo de reporte o de duración/motivo de suspensión, con sus estados enviado y error). `CommentRow` monta el panel bajo
el cuerpo cuando se abre y lleva el foco a su campo; al enviar o cancelar, el foco vuelve al disparador «⋯». Las reseñas, que también
usan `ContentActions`, conservan su presentación actual con un envoltorio que compone las dos piezas como antes.

*Implementación:* el estado y las peticiones viven en un hook (`useContentActions`) y los formularios, el error y
las confirmaciones en `ContentActionPanel`; `ContentActions` (reseñas) compone ambos con los enlaces de siempre.
Bloquear pasó de `window.confirm` a `ConfirmDialog` en los dos sitios, por la misma razón que Borrar (D5).

### D5. Borrar con `ConfirmDialog`
El ítem «Borrar» abre `ConfirmDialog` (`danger`, título «¿Borrar este comentario?», el texto actual de `deleteCommentConfirm` como
mensaje, «Borrar» y «Cancelar»). Al confirmar se borra y la fila desaparece; el foco pasa a la fila siguiente (o al encabezado de la
sección si era la última). Al cancelar, vuelve a «⋯».

### D6. Edición en la fila y errores locales
«Editar» reemplaza el cuerpo por un `textarea` con la altura del texto (mínimo 3 filas), enfocado y con el cursor al final, y
«Guardar»/«Cancelar»; `Escape` cancela. Mientras se edita, la fila de acciones se oculta (como hoy). Cada `CommentRow` guarda su propio
`errorCode` y lo pinta con `role="alert"` bajo el cuerpo; el `errorCode` de `Comments` queda solo para crear, filtrar y paginar.

### D7. `user.avatarUrl` en lote
`listComments`, `listReplies` y `getRootComment` (`src/services/social.ts`) ya seleccionan el autor con un `join` a `app_user`; se suma
`avatarImageId` a esa selección y, sobre la página ya recortada, una sola llamada a `resolveImageUrls`
(`src/services/storage/avatar-urls.ts`, como `attachAuthorAvatars` en `feed.ts`). `createComment`, `createReply` y `updateComment`
devuelven el comentario con el mismo campo, para que el comentario recién publicado o editado muestre el avatar sin recargar. `serializeComment` devuelve `user.avatarUrl: string | null` (`null` para una cuenta desactivada). En el esquema Zod el campo
es `nullable().default(null)`, así que respuestas cacheadas sin él siguen validando. Las demás superficies que serializan comentarios
(comentarios populares de Inicio, dirección propia del comentario) no cambian en esta fase.

## Risks / Trade-offs

- **Menos visibilidad de Reportar** → la Ayuda y las Directrices lo nombran y sigue a un toque más; el ítem conserva el nombre
  «Reportar», así que el texto de la Ayuda sigue siendo exacto.
- **`ContentActions` cambia de forma** y lo usan también las reseñas → el envoltorio conserva su salida actual y sus tests existentes
  siguen pasando sin cambios.
- **Fecha relativa en el servidor vs. el cliente** → `RelativeDate` ya resuelve la hidratación en el feed; se reutiliza tal cual.
- **Sin tarjetas, los comentarios largos pueden fundirse** → la línea entre filas y el avatar en la columna izquierda marcan el
  comienzo de cada uno; se revisa con el texto más largo real en 390 px.

## Migration Plan

Sin migración ni datos nuevos. El despliegue es un cambio de interfaz más un campo aditivo en la respuesta; revertir el commit basta.
