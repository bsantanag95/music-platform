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

### Requirement: Formulario para comentar

Con sesión, la sección de comentarios SHALL mostrar el formulario plegado: una sola línea con el avatar de quien mira y una pregunta
según la página («¿Qué le dirías a alguien que llega a {artista}?» en artista; «¿Qué te parece {título}?» en álbum y canción). Abrirlo
SHALL desplegar un área de texto enfocada, que crece con el contenido, y una barra con el contador de caracteres (`n / 5000`, destacado
desde 4500), un enlace a las Directrices de la comunidad, «Cancelar» y «Publicar». En artista, la barra SHALL incluir el tema como un
grupo de opciones (`radiogroup`) navegable con flechas. «Publicar» SHALL estar deshabilitado con el texto vacío o solo con espacios, y
`Ctrl+Enter` o `⌘+Enter` SHALL publicar. Al publicar, el comentario SHALL aparecer primero en la lista, el formulario SHALL vaciarse y
plegarse, la publicación SHALL anunciarse con `role="status"` y el foco SHALL pasar al comentario nuevo. Un error al publicar SHALL
mostrarse dentro del formulario sin perder el texto. «Cancelar» o `Escape` SHALL plegar el formulario; con texto escrito, SHALL pedir
confirmación con el diálogo del sitio antes de descartarlo.

#### Scenario: Abrir el formulario en un álbum
- **WHEN** una persona con sesión activa el campo «¿Qué te parece Dr. Feelgood?» de un álbum
- **THEN** se despliega el área de texto con el foco, el contador «0 / 5000», el enlace a las Directrices, «Cancelar» y «Publicar»
  deshabilitado, sin selector de tema

#### Scenario: Publicar con el teclado
- **WHEN** una persona escribe un comentario y pulsa `Ctrl+Enter`
- **THEN** el comentario se publica, aparece primero en la lista con el foco, el formulario queda plegado y vacío y se anuncia
  «Comentario publicado»

#### Scenario: Cerca del límite
- **WHEN** el texto llega a 4500 caracteres
- **THEN** el contador se destaca y anuncia cuántos quedan, y el campo no acepta más de 5000

#### Scenario: Cancelar con texto
- **WHEN** una persona con texto escrito pulsa «Cancelar»
- **THEN** se pide confirmación para descartarlo; al confirmar, el formulario queda plegado y vacío

#### Scenario: Error al publicar
- **WHEN** el servidor rechaza la publicación por una suspensión social
- **THEN** el mensaje del código de error aparece dentro del formulario y el texto sigue escrito

### Requirement: Invitación a comentar sin sesión

Sin sesión, la sección SHALL mostrar un único bloque «Únete a la conversación» que explica qué permite una cuenta (comentar, responder y
marcar los comentarios que gustan) con las acciones «Iniciar sesión» y «Crear cuenta». Sin comentarios, el bloque SHALL decir además que
todavía no hay comentarios y SHALL ocupar el lugar del estado vacío; con comentarios, SHALL ir arriba de la lista. Las dos acciones SHALL
llevar la intención de comentar en esa página.

#### Scenario: Canción con comentarios, sin sesión
- **WHEN** un visitante sin sesión abre una canción con comentarios
- **THEN** ve arriba de la lista «Únete a la conversación» con «Iniciar sesión» y «Crear cuenta», y ningún formulario

#### Scenario: Artista sin comentarios, sin sesión
- **WHEN** un visitante sin sesión abre un artista sin comentarios
- **THEN** ve un solo bloque que dice que todavía no hay comentarios e invita a unirse, sin chips de tema ni otro estado vacío

### Requirement: Volver a comentar tras autenticarse

La intención de autenticación SHALL admitir una forma «comentar» con el tipo de página (`artist`, `album` o `song`) y el UUID del
objeto, en el parámetro `comentar=<tipo>:<uuid>`. El registro, el login y el flujo de Google SHALL conservarla como las demás
intenciones; un tipo desconocido o un identificador inválido SHALL descartarse. Con la persona autenticada, el destino SHALL armarlo el
servidor: la página de ese artista, álbum o canción con el fragmento `#comentar`. Si llegan varias intenciones, la de comentar SHALL ser
la de menor prioridad. Al cargar la página con sesión y `#comentar`, la sección SHALL abrir el formulario, llevarlo a la vista,
enfocarlo y quitar el fragmento de la dirección.

#### Scenario: Iniciar sesión desde un álbum
- **WHEN** un visitante pulsa «Iniciar sesión» en los comentarios de un álbum e inicia sesión
- **THEN** vuelve a ese álbum con el formulario de comentario abierto y enfocado

#### Scenario: Crear cuenta desde un artista
- **WHEN** un visitante pulsa «Crear cuenta» en los comentarios de un artista y completa el registro
- **THEN** llega a ese artista con el formulario abierto, aunque la bienvenida quede pendiente

#### Scenario: Intención manipulada
- **WHEN** una petición de login trae `comentar=album:../../admin` o `comentar=user:<uuid>`
- **THEN** la intención se descarta y el login sigue sin ella

### Requirement: Estado vacío de los comentarios

Con sesión, sin comentarios y sin filtro de tema, la sección SHALL mostrar bajo el formulario plegado un título «Todavía no hay
comentarios» y una línea que invita a escribir el primero. En artista SHALL además ofrecer los cuatro temas con su descripción como
atajos; elegir uno SHALL abrir el formulario con ese tema elegido.

#### Scenario: Álbum sin comentarios
- **WHEN** una persona con sesión abre un álbum sin comentarios
- **THEN** ve el formulario plegado, «Todavía no hay comentarios» y la línea de invitación, sin atajos de tema

#### Scenario: Atajo de tema en un artista
- **WHEN** una persona con sesión pulsa el atajo «Álbumes · Discos, ediciones, comparaciones» en un artista sin comentarios
- **THEN** el formulario se abre con el foco en el texto y el tema Álbumes elegido

### Requirement: Conteo de comentarios

El listado de comentarios de un artista, álbum o canción SHALL devolver `total`, la cantidad de comentarios raíz visibles del objeto
(sin respuestas, sin los ocultos por moderación, con los de cuentas desactivadas), independiente del filtro de tema y de la página. La
sección SHALL titularse «Comentarios · N» cuando N > 0 y «Comentarios» cuando no hay ninguno. Al publicar, borrar o bloquear, la cifra
SHALL actualizarse sin recargar la página.

#### Scenario: Título con la cifra
- **WHEN** una persona abre un álbum con 14 comentarios raíz visibles y 5 respuestas
- **THEN** la sección se titula «Comentarios · 14»

#### Scenario: Publicar suma uno
- **WHEN** una persona publica un comentario en un álbum con 14
- **THEN** el título pasa a «Comentarios · 15» sin recargar

#### Scenario: Comentario oculto
- **WHEN** un moderador oculta uno de los 14 comentarios
- **THEN** quien abre la página ve «Comentarios · 13»

### Requirement: Orden de los comentarios

El listado SHALL aceptar `sort=recent` (por defecto, del más reciente al más antiguo) o `sort=liked` («Más apreciados»); otro valor
SHALL responder `VALIDATION_ERROR`. «Más apreciados» SHALL ordenar por likes contando solo desde el umbral en que la cifra se muestra
(3); los comentarios por debajo del umbral SHALL quedar después, por fecha, de modo que el orden no revele diferencias entre cifras
ocultas. Con 2 o más comentarios, la sección SHALL ofrecer el control «Recientes · Más apreciados» (botones con `aria-pressed`);
cambiarlo SHALL volver a la primera página conservando el filtro de tema, y «Cargar más» SHALL conservar el orden.

#### Scenario: Más apreciados
- **WHEN** un álbum tiene comentarios con 12, 4, 2 y 0 likes y la persona elige «Más apreciados»
- **THEN** el orden es 12, 4 y después los de 2 y 0 likes del más reciente al más antiguo

#### Scenario: Un solo comentario
- **WHEN** un álbum tiene un comentario
- **THEN** la sección no muestra el control de orden

#### Scenario: Orden y tema
- **WHEN** en un artista con el chip «Álbumes» activo se elige «Más apreciados» y luego «Cargar más»
- **THEN** las dos peticiones piden el tema `albums` con `sort=liked`

### Requirement: Valoración pública del autor

En álbum y canción, cada comentario raíz SHALL traer `authorRating` con las estrellas que su autor le puso a ese mismo objeto, solo
cuando esa valoración ya es pública: acompaña una reseña del autor sobre el objeto, o está destacada o compartida y el perfil del autor
es público. En cualquier otro caso, y siempre en artista, en las respuestas y en cuentas desactivadas, SHALL ser `null`. El valor
SHALL ser el mismo para cualquier visitante. La fila SHALL mostrar esas estrellas junto al nombre, con un texto accesible que diga la
nota.

#### Scenario: Autor con reseña
- **WHEN** el autor de un comentario sobre un álbum también escribió una reseña de ese álbum con 4,5 estrellas
- **THEN** la fila muestra 4,5 estrellas junto a su nombre, también a un visitante sin sesión

#### Scenario: Valoración solo para seguidores
- **WHEN** el autor valoró el álbum con 3 estrellas, sin reseña, sin destacarla ni compartirla
- **THEN** la fila no muestra estrellas, ni siquiera a sus seguidores

#### Scenario: Perfil privado con valoración destacada
- **WHEN** el autor tiene el perfil privado y la valoración destacada, sin reseña
- **THEN** la fila no muestra estrellas

#### Scenario: Comentario de artista
- **WHEN** una persona abre los comentarios de un artista
- **THEN** ninguna fila muestra la valoración de su autor

### Requirement: Lado votado junto al autor en un duelo
En los comentarios de un duelo, la fila SHALL mostrar junto al nombre del autor el lado por el que votó ("votó por X"),
si votó; si no votó o retiró su voto, no SHALL mostrarse nada. El formulario para comentar en un duelo SHALL avisar
antes de publicar que el comentario mostrará el voto de quien lo escribe. Los duelos SHALL NOT tener temas. Crear
comentarios en duelos SHALL limitarse a 30 por cuenta por hora.

#### Scenario: Comentario de quien votó
- **WHEN** una persona que votó por Chappell Roan comenta en el duelo
- **THEN** su comentario muestra "votó por Chappell Roan"

#### Scenario: Cambia el voto después de comentar
- **WHEN** esa persona cambia su voto a Sabrina Carpenter
- **THEN** su comentario pasa a mostrar "votó por Sabrina Carpenter"

#### Scenario: Aviso en el formulario
- **WHEN** una persona abre el formulario para comentar en un duelo
- **THEN** ve que su comentario mostrará su voto

#### Scenario: Límite de comentarios en duelos
- **WHEN** una cuenta intenta publicar su comentario número 31 en duelos dentro de una hora
- **THEN** la respuesta es `429` y el comentario no se guarda

