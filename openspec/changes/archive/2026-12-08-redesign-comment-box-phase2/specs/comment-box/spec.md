## ADDED Requirements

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
