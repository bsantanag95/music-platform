## Why

La auditoría de la caja de comentarios (2026-12-08, mockups en `mockups/comments-2026-12/`, dirección **A · Conversación**) encontró que
escribir un comentario parece un formulario de administración: un rótulo «Comentario» que repite el título, un área de texto de cuatro
filas siempre abierta, el tema en un `<select>` nativo, ni contador del límite de 5000 caracteres ni enlace a las Directrices, y el error
lejos del texto. Sin sesión solo hay un enlace «Inicia sesión para comentar», sin «Crear cuenta» ni una razón, y tras iniciar sesión la
persona vuelve a Inicio, no a la página que quería comentar. El estado vacío dice «Todavía no hay comentarios» y nada más, y en artista
los chips de tema aparecen aunque no haya nada que filtrar. La Fase 1 (`redesign-comment-box-phase1`, en `main`) rehízo la fila del
comentario; esta es la Fase 2 de tres: el formulario, la invitación sin sesión y el estado vacío.

## What Changes

- **Formulario plegado.** Con sesión, la sección muestra una sola línea con tu avatar y una pregunta según la página («¿Qué te parece
  *Dr. Feelgood*?» en álbum y canción, «¿Qué le dirías a alguien que llega a *Mötley Crüe*?» en artista). Al enfocarla se despliega:
  - Área de texto que crece con el contenido, con el rótulo solo para lectores de pantalla.
  - En artista, el **tema como pastillas** (`radiogroup`, navegable con flechas) en lugar del `<select>`; arranca en el chip activo o
    en General, como hoy.
  - Una barra con el **contador** (`n / 5000`, en ámbar desde 4500), el enlace a las **Directrices de la comunidad**, «Cancelar» y
    «Publicar»; `Ctrl/⌘+Enter` publica.
  - El error de publicar se muestra dentro del formulario.
  - «Cancelar» pliega el formulario; si hay texto, pide confirmación con `ConfirmDialog` antes de descartarlo.
  - Al publicar, el formulario se vacía y se pliega, el comentario nuevo aparece arriba y se anuncia con `role="status"`.
- **Invitación sin sesión.** En lugar del enlace suelto, un bloque **«Únete a la conversación»** con una línea («Con una cuenta puedes
  comentar, responder y marcar los comentarios que te gustan»), **«Iniciar sesión»** y **«Crear cuenta»**. Sin comentarios, el bloque
  dice además que todavía no hay comentarios: una sola invitación, como pide hoy `album-page-layout`.
- **Volver a comentar tras autenticarse.** Los dos botones llevan una **intención «comentar»** (`comentar=<tipo>:<id>`), una cuarta
  forma de la intención de autenticación que ya usan las Láminas (ADR 0052/0054/0055): tras iniciar sesión, registrarse o pasar por
  Google, la persona vuelve a la página del artista, álbum o canción con el formulario abierto y enfocado (`#comentar`). El destino lo
  arma el servidor a partir del tipo y el UUID; no hay `?next=` libre.
- **Estado vacío.** Con sesión y sin comentarios: «Todavía no hay comentarios» y una línea que invita a empezar. En artista, además,
  los cuatro temas con su descripción («Para empezar · Por dónde entrar a su música», etc.) como atajos que abren el formulario con
  ese tema. Los chips de filtro se ocultan cuando el artista no tiene comentarios y el filtro es «Todos»; con un tema activo siguen
  visibles para volver.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `comment-box`: requisitos nuevos para el formulario plegado, la invitación sin sesión, la vuelta a comentar tras autenticarse y el
  estado vacío.
- `artist-comment-topics`: el selector de tema pasa a pastillas dentro del formulario y los chips de filtro se ocultan sin
  comentarios.
- `album-page-layout`: «Comentarios sin sesión en una frase» pasa a ser una invitación con iniciar sesión y crear cuenta, sigue siendo
  una sola por sección.

## Impact

- **Componentes:** `Comments` (formulario, invitación y estado vacío; props nuevas `targetName` y `viewer`), `CommentComposer` y
  `CommentsInvite` nuevos, `ConfirmDialog` reutilizado.
- **Páginas:** artista, álbum y canción pasan `targetName` y `viewer` (nombre, usuario y avatar de quien mira). El avatar sale de la
  sesión con el mismo `resolveImageUrl` que el layout, envuelto en `cache()` para no repetir la consulta en el mismo render.
- **Autenticación:** `src/lib/laminas/intent.ts` suma la forma `{ kind: "comment", target, id }` y el parámetro `comentar`; el login,
  el registro y el flujo de Google ya la transportan con `parseBuildIntent`/`normalizeBuildIntent`. ADR nuevo (0076) que amplía el 0055.
- **i18n:** claves nuevas en `messages/{es,en}/catalog.json` (preguntas por página, invitación, contador, Directrices, descartar,
  descripciones de tema, estado vacío) y, si hace falta, en `auth.json`; regenerar `src/i18n/client-messages.json`.
- **Docs:** `docs/05-features/ratings-and-reviews.md` (presentación, Fase 2), `docs/02-architecture/auth.md` y
  `docs/05-features/sharing.md` donde enumeran las intenciones, `docs/04-api/contracts.md` si documenta los parámetros de
  `/api/auth/google/start`. La Ayuda no describe el formulario; ninguna página legal cambia (no hay datos ni cookies nuevos: la
  intención viaja en la URL y en la cookie del flujo de Google que ya existe).
- Sin cambios de esquema, de API de comentarios ni dependencias nuevas.
