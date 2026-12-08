## MODIFIED Requirements

### Requirement: Interfaz de hilo en la página de artista
En la sección Comentarios de un artista, cada comentario raíz SHALL ofrecer en su fila de acciones
«Responder», rotulado con la cantidad de respuestas cuando las hay («3 respuestas»), que despliega o
pliega su hilo (`aria-expanded`) y, con sesión, lleva el foco al campo para responder al final del
hilo. Sin sesión, el control SHALL mostrarse solo cuando hay respuestas, para leerlas. Las respuestas SHALL mostrarse con la fila compacta de `comment-box`, con sangría mínima, de la
más antigua a la más reciente, sin más niveles. Las páginas de álbum y de canción SHALL NOT mostrar
controles de respuesta.

#### Scenario: Desplegar un hilo
- **WHEN** una persona pulsa «3 respuestas» en un comentario
- **THEN** se cargan y muestran las respuestas bajo ese comentario y el control queda con
  `aria-expanded="true"`

#### Scenario: Responder sin respuestas previas
- **WHEN** una persona con sesión pulsa «Responder» en un comentario sin respuestas
- **THEN** se despliega el hilo vacío con el campo para responder enfocado

#### Scenario: Sin sesión y sin respuestas
- **WHEN** un visitante sin sesión ve un comentario de artista sin respuestas
- **THEN** la fila no muestra «Responder»

#### Scenario: Responder desde el hilo
- **WHEN** una persona con sesión escribe una respuesta y la publica
- **THEN** la respuesta aparece al final del hilo y `replyCount` sube en uno

#### Scenario: Álbum y canción
- **WHEN** una persona abre un álbum o una canción
- **THEN** no ve botón de responder ni conteo de respuestas
