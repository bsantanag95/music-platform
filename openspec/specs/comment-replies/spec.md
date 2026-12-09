# comment-replies Specification

## Purpose
Respuestas de un solo nivel a los comentarios de artista, álbum y canción: estructura, herencia de tema (solo artista) y objetivo, listado de raíces con conteo, lectura del hilo, interfaz de hilo en las tres páginas, límites (bloqueos, moderación) y su ausencia en feed y populares.
## Requirements
### Requirement: La respuesta hereda tema y objetivo de su raíz
Una respuesta SHALL pertenecer al mismo objeto (artista, álbum o canción) que su raíz y SHALL NOT tener tema propio:
en artista su tema es el de la raíz; en álbum y canción no hay tema. El objetivo de la respuesta SHALL fijarlo el
servidor a partir de la raíz y nunca el cliente. Una respuesta SHALL NOT poder tener a su vez respuestas.

#### Scenario: Tema heredado
- **WHEN** se lista el hilo de una raíz del tema "Para empezar"
- **THEN** sus respuestas se presentan dentro de ese tema sin tema propio

#### Scenario: Objetivo copiado de la raíz
- **WHEN** se responde a un comentario de un álbum enviando además otro objetivo en la petición
- **THEN** la respuesta pertenece al álbum de la raíz

#### Scenario: La base impide un tema propio
- **WHEN** se intenta insertar directamente una respuesta con `topic` no nulo
- **THEN** la inserción falla por restricción

### Requirement: El listado de comentarios solo trae raíces
El listado de comentarios de un artista, un álbum o una canción SHALL devolver únicamente comentarios raíz, con el
filtro por tema (solo artista), el orden y la paginación vigentes, y SHALL incluir en cada uno `replyCount`: la
cantidad de respuestas visibles. `replyCount` SHALL excluir respuestas ocultas por moderación y respuestas de cuentas
desactivadas. `total`, las cifras por tema y el orden por likes SHALL contar solo raíces.

#### Scenario: Raíces con conteo
- **WHEN** un comentario raíz tiene tres respuestas visibles
- **THEN** el listado lo devuelve con `replyCount` 3 y sin incluir las respuestas

#### Scenario: Respuesta oculta
- **WHEN** una de esas respuestas queda oculta por moderación
- **THEN** `replyCount` pasa a 2

#### Scenario: Una respuesta no aparece como raíz
- **WHEN** existe una respuesta en un álbum
- **THEN** no figura entre los elementos del listado de comentarios del álbum ni suma en `total`

### Requirement: Lectura del hilo
Las respuestas de un comentario raíz SHALL obtenerse de forma paginada y ordenadas de la más
antigua a la más reciente. Pedir el hilo de un comentario que no es raíz, que no existe o que está
oculto SHALL responder `COMMENT_NOT_FOUND`. La lectura SHALL ser pública, con sesión opcional para
`likedByMe`.

#### Scenario: Orden de lectura
- **WHEN** se lee el hilo de una raíz con respuestas de distintos momentos
- **THEN** aparecen de la más antigua a la más reciente

#### Scenario: Hilo de una raíz oculta
- **WHEN** se pide el hilo de una raíz oculta por moderación
- **THEN** se responde `COMMENT_NOT_FOUND`

### Requirement: Borrado y moderación de una raíz
Borrar una raíz SHALL borrar físicamente todas sus respuestas y los likes de unas y otras. Borrar
una respuesta SHALL borrar solo esa respuesta. Una raíz oculta por moderación SHALL ocultar su hilo.
Una respuesta SHALL poder moderarse, reportarse, editarse (solo el autor, solo el texto) y borrarse
por separado sin afectar a su raíz.

#### Scenario: Borrar la raíz
- **WHEN** la autora de una raíz con tres respuestas la borra
- **THEN** la raíz y sus tres respuestas dejan de existir

#### Scenario: Borrar una respuesta
- **WHEN** la autora de una respuesta la borra
- **THEN** solo desaparece esa respuesta y `replyCount` de la raíz baja en uno

#### Scenario: Reporte de una respuesta
- **WHEN** una persona reporta una respuesta
- **THEN** el reporte se registra como `targetType: "comment"` sobre esa respuesta

### Requirement: Bloqueos y cuentas desactivadas en las respuestas
Las respuestas SHALL respetar bloqueos y cuentas desactivadas igual que los comentarios raíz.
Responder a un comentario cuya autora bloqueó a quien responde, o a la que quien responde bloqueó,
SHALL rechazarse con `BLOCKED`, igual que dar like.

#### Scenario: Bloqueo
- **WHEN** existe un bloqueo en cualquier dirección entre quien responde y la autora de la raíz
- **THEN** responder se rechaza con `BLOCKED` y no se crea ninguna fila

#### Scenario: Cuenta desactivada
- **WHEN** la autora de una respuesta desactiva su cuenta
- **THEN** su respuesta se muestra como cuenta desactivada y deja de contar en `replyCount`

### Requirement: Responder a un comentario
Una persona autenticada SHALL poder responder a un comentario visible de un artista, de un álbum o de una canción. La
respuesta SHALL quedar asociada a ese comentario como su raíz. Responder a una respuesta SHALL crear una nueva
respuesta de la misma raíz, no un nivel más. Responder SHALL requerir sesión y que la actividad social no esté
suspendida (`SOCIAL_SUSPENSION_ACTIVE`), igual que comentar.

#### Scenario: Responder a un tema
- **WHEN** una persona autenticada responde a un comentario raíz de un artista
- **THEN** se crea la respuesta con el texto dado, asociada a esa raíz, y la respuesta del servidor
  la incluye con el tema de la raíz

#### Scenario: Responder a un comentario de álbum
- **WHEN** una persona autenticada responde a un comentario raíz de un álbum
- **THEN** se crea la respuesta asociada a esa raíz, sin tema, y pertenece al mismo álbum

#### Scenario: Responder a un comentario de canción
- **WHEN** una persona autenticada responde a un comentario raíz de una canción
- **THEN** se crea la respuesta asociada a esa raíz, sin tema, y pertenece a la misma canción

#### Scenario: Responder a una respuesta
- **WHEN** una persona responde a una respuesta existente
- **THEN** la nueva respuesta queda asociada a la raíz de la primera, no a la respuesta

#### Scenario: Sin sesión
- **WHEN** una petición sin sesión intenta responder
- **THEN** se rechaza como no autenticada

#### Scenario: Raíz inexistente u oculta
- **WHEN** se responde a un comentario que no existe o que está oculto por moderación
- **THEN** se rechaza con `COMMENT_NOT_FOUND` y no se crea ninguna fila

#### Scenario: Texto inválido
- **WHEN** el texto de la respuesta está vacío o supera el máximo de un comentario
- **THEN** se rechaza con `INVALID_COMMENT`

### Requirement: Interfaz de hilo en las páginas de artista, álbum y canción
En la sección Comentarios de un artista, un álbum o una canción, cada comentario raíz SHALL ofrecer en su fila de
acciones «Responder», rotulado con la cantidad de respuestas cuando las hay («3 respuestas»), que despliega o pliega su
hilo (`aria-expanded`) y, con sesión, lleva el foco al campo para responder al final del hilo. Sin sesión, el control
SHALL mostrarse solo cuando hay respuestas, para leerlas. Las respuestas SHALL mostrarse con la fila compacta de
`comment-box`, con sangría mínima, de la más antigua a la más reciente, sin más niveles. En álbum y canción ni las
raíces ni las respuestas SHALL mostrar etiqueta de tema. Un enlace con `?thread=<rootId>` SHALL abrir ese hilo y
llevarlo a la vista en las tres páginas.

#### Scenario: Desplegar un hilo
- **WHEN** una persona pulsa «3 respuestas» en un comentario
- **THEN** se cargan y muestran las respuestas bajo ese comentario y el control queda con
  `aria-expanded="true"`

#### Scenario: Responder sin respuestas previas
- **WHEN** una persona con sesión pulsa «Responder» en un comentario sin respuestas
- **THEN** se despliega el hilo vacío con el campo para responder enfocado

#### Scenario: Sin sesión y sin respuestas
- **WHEN** un visitante sin sesión ve un comentario sin respuestas
- **THEN** la fila no muestra «Responder»

#### Scenario: Responder desde el hilo
- **WHEN** una persona con sesión escribe una respuesta y la publica
- **THEN** la respuesta aparece al final del hilo y `replyCount` sube en uno

#### Scenario: Álbum y canción
- **WHEN** una persona con sesión abre un álbum o una canción con comentarios
- **THEN** cada comentario ofrece «Responder» y su hilo, sin etiqueta de tema

#### Scenario: Enlace a un hilo de canción
- **WHEN** una persona abre una canción con `?thread=<rootId>` de uno de sus comentarios
- **THEN** ese hilo aparece desplegado y en la vista

