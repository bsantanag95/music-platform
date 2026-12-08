# comment-box Specification

## Purpose
Presentación común de la sección de comentarios de artista, álbum y canción: fila de comentario (avatar, autoría, fecha), una sola fila de acciones con el menú «⋯», confirmación de borrado, edición y errores en la fila, respuestas compactas y el avatar del autor en la respuesta de la API.
## Requirements
### Requirement: Fila de comentario

La sección de comentarios de un artista, un álbum y una canción SHALL mostrar cada comentario como una fila sin tarjeta, separada
de la siguiente por una línea fina, con el avatar del autor a la izquierda y, a la derecha, una línea de autoría, el texto y una
fila de acciones. La línea de autoría SHALL incluir el nombre del autor enlazado a su perfil, la etiqueta «Tú» cuando el comentario
es de quien mira, el tema en los comentarios de artista y la fecha relativa de publicación en un elemento `<time>` con la fecha
completa accesible. El avatar SHALL ser la foto de perfil o, si no hay, las iniciales. El comentario de una cuenta desactivada SHALL
mostrar un avatar neutro y «Cuenta desactivada» sin enlace. Cada fila SHALL conservar `id="comment-<id>"` para los enlaces
`?thread=` y las direcciones propias.

#### Scenario: Comentario de otra persona
- **WHEN** un visitante sin sesión abre un álbum con un comentario de `rockero_tardio` publicado hace dos días
- **THEN** la fila muestra el avatar de `rockero_tardio`, su nombre enlazado a su perfil, «hace 2 días» en un `<time>` con la fecha
  completa y el texto, sin borde de tarjeta alrededor

#### Scenario: Comentario propio
- **WHEN** una persona con sesión ve un comentario suyo en un artista
- **THEN** la línea de autoría muestra su nombre, la etiqueta «Tú», el tema y la fecha

#### Scenario: Cuenta desactivada
- **WHEN** se muestra un comentario de una cuenta desactivada
- **THEN** la fila muestra un avatar neutro y «Cuenta desactivada» sin enlace ni tarjeta flotante

#### Scenario: Sin foto de perfil
- **WHEN** el autor no tiene foto de perfil
- **THEN** el avatar muestra sus iniciales

### Requirement: Una sola fila de acciones

Cada comentario SHALL mostrar como mucho una fila de acciones, en este orden: like (con las reglas de `comment-likes`), «Responder»
(solo en raíces de artista), «Compartir» (solo en raíces cuyo autor no está desactivado) y un menú «⋯» rotulado «Más acciones». El
menú SHALL contener «Editar» y «Borrar» en el comentario propio; «Reportar» y «Bloquear a @usuario» en un comentario ajeno para
quien tiene sesión; y además «Suspender a @usuario» para quien tiene permiso de moderación. Bloquear y Suspender SHALL omitirse en
comentarios de una cuenta desactivada. Sin sesión SHALL NOT mostrarse el menú. Con puntero grueso, cada acción de la fila y el
disparador del menú SHALL medir al menos 44 px de alto. Mientras se edita un comentario, su fila de acciones SHALL ocultarse.

#### Scenario: Comentario ajeno con sesión
- **WHEN** una persona con sesión sin permisos de moderación ve un comentario ajeno de un artista
- **THEN** ve en una sola fila like, «Responder», «Compartir» y «⋯», y el menú ofrece «Reportar» y «Bloquear a @autor»

#### Scenario: Comentario propio
- **WHEN** la autora abre «⋯» en su comentario
- **THEN** el menú ofrece «Editar» y «Borrar» y no ofrece reportar ni bloquear

#### Scenario: Moderador
- **WHEN** una persona con permiso de moderación abre «⋯» en un comentario ajeno
- **THEN** el menú ofrece «Reportar», «Bloquear a @autor» y «Suspender a @autor»

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión ve un comentario de una canción
- **THEN** ve la cifra de likes si llega al umbral y «Compartir», y no ve «⋯»

#### Scenario: Álbum y canción
- **WHEN** una persona con sesión ve un comentario de un álbum
- **THEN** la fila no ofrece «Responder»

### Requirement: Confirmación de borrado

Borrar un comentario propio SHALL pedir confirmación con el diálogo de confirmación del sitio, marcado como acción peligrosa, y
SHALL NOT usar el diálogo nativo del navegador. Al confirmar, el comentario SHALL desaparecer de la lista y el foco SHALL pasar a la
fila siguiente o, si no hay, al encabezado de la sección. Al cancelar, el comentario SHALL seguir y el foco SHALL volver a «⋯».

#### Scenario: Confirmar el borrado
- **WHEN** la autora elige «Borrar» en «⋯» y confirma en el diálogo
- **THEN** el comentario se borra, desaparece de la lista y el foco pasa a la fila siguiente

#### Scenario: Cancelar el borrado
- **WHEN** la autora elige «Borrar» y cancela
- **THEN** no se borra nada y el foco vuelve a «⋯» de ese comentario

### Requirement: Edición en la fila

«Editar» SHALL reemplazar el texto del comentario por un campo con el texto actual, enfocado, con «Guardar» y «Cancelar»; `Escape`
SHALL cancelar. Al guardar o cancelar, el foco SHALL volver a «⋯». En artista, editar SHALL cambiar solo el texto (ver
`artist-comment-topics`).

#### Scenario: Editar y guardar
- **WHEN** la autora elige «Editar», cambia el texto y pulsa «Guardar»
- **THEN** la fila muestra el texto nuevo y el foco vuelve a «⋯»

#### Scenario: Cancelar con Escape
- **WHEN** la autora pulsa `Escape` mientras edita
- **THEN** la fila vuelve a mostrar el texto anterior sin guardar

### Requirement: Errores en la fila del comentario

Un error al editar, borrar, reportar, bloquear o suspender SHALL mostrarse con `role="alert"` en la fila del comentario afectado, no
en la cabecera de la sección. Los errores al publicar, filtrar o cargar más SHALL seguir mostrándose a nivel de la sección.

#### Scenario: Falla el borrado
- **WHEN** la autora confirma el borrado y el servidor responde un error
- **THEN** el comentario sigue en la lista y el mensaje del código de error aparece en su fila

### Requirement: Respuestas con la misma fila

Las respuestas de un hilo de artista SHALL mostrarse con la misma fila en tamaño compacto (avatar más pequeño, nombre, «Tú» si
corresponde, fecha relativa, texto y acciones), con sangría mínima bajo su raíz. Las respuestas SHALL NOT ofrecer «Compartir» ni
«Responder».

#### Scenario: Hilo desplegado
- **WHEN** una persona despliega un hilo con dos respuestas
- **THEN** cada respuesta muestra avatar, nombre, fecha y texto, con like y «⋯» según quién mira, y sin «Compartir» ni «Responder»

### Requirement: Avatar del autor en la respuesta de comentarios

El listado de comentarios de un objetivo, el hilo de respuestas, la raíz pedida por `?thread=` y las respuestas de crear, responder
y editar SHALL incluir en cada comentario `user.avatarUrl` (dirección de la foto de perfil o `null`; `null` para una cuenta
desactivada). Las direcciones SHALL resolverse con una consulta por página, no una por comentario.

#### Scenario: Listado con avatares
- **WHEN** se pide la primera página de comentarios de un artista con autores con y sin foto
- **THEN** cada comentario trae `user.avatarUrl` con la dirección o `null`, y la resolución de avatares es una sola consulta para
  toda la página

