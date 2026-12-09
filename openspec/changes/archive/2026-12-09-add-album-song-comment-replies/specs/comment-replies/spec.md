## RENAMED Requirements

- FROM: `### Requirement: Responder a un comentario de artista`
- TO: `### Requirement: Responder a un comentario`

- FROM: `### Requirement: Interfaz de hilo en la página de artista`
- TO: `### Requirement: Interfaz de hilo en las páginas de artista, álbum y canción`

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Solo los comentarios de artista admiten respuestas
**Reason**: Los motivos de la restricción (comentarios de álbum y canción como opinión suelta y la falta de avisos)
ya no aplican: existen las notificaciones de respuesta y la caja de comentarios rediseñada muestra la conversación.
**Migration**: Sin migración de datos. El código `REPLIES_NOT_ALLOWED` deja de emitirse y se retira del contrato.
