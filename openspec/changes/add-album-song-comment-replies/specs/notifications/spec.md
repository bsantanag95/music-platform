## RENAMED Requirements

- FROM: `### Requirement: Notificación por respuesta a un tema propio`
- TO: `### Requirement: Notificación por respuesta a un comentario propio`

## MODIFIED Requirements

### Requirement: Notificación por respuesta a un comentario propio

Cuando una persona responde a un comentario raíz de un artista, un álbum o una canción (directamente o respondiendo a
una de sus respuestas), el sistema SHALL crear una notificación `comment_reply` para el autor de la raíz, en la misma
transacción que la respuesta. El sistema SHALL NOT notificar al autor de la raíz por sus propias respuestas. La
entrada SHALL nombrar el objeto: «a tu tema en *Artista*» en artista y «a tu comentario en *Título*» en álbum y
canción, y SHALL enlazar al hilo (`?thread=<rootId>`) en la página de ese objeto.

#### Scenario: Respuesta a un tema ajeno

- **WHEN** Bruno responde al tema que Ana abrió en la página de un artista
- **THEN** Ana tiene una notificación `comment_reply` con Bruno como actor y la respuesta como objeto

#### Scenario: Respuesta a un comentario de álbum

- **WHEN** Bruno responde al comentario que Ana escribió en un álbum
- **THEN** Ana tiene una notificación `comment_reply` que dice que Bruno respondió a su comentario en ese álbum y
  enlaza al hilo en la página del álbum

#### Scenario: Respuesta propia

- **WHEN** Ana responde en su propio tema
- **THEN** no se crea ninguna notificación para Ana

#### Scenario: La respuesta falla

- **WHEN** la creación de la respuesta es rechazada (bloqueo, raíz oculta, validación)
- **THEN** no se crea ninguna notificación

### Requirement: Notificación por respuesta en un hilo donde se participó

Cuando una persona responde en un hilo de un artista, un álbum o una canción, el sistema SHALL crear una notificación
`thread_reply` para cada autor distinto de respuestas visibles anteriores del mismo hilo, excepto el autor de la raíz
(que recibe `comment_reply`) y quien responde. El tipo SHALL estar activado por defecto.

#### Scenario: Participante previo

- **WHEN** Carla respondió antes en el tema de Ana y luego Bruno responde
- **THEN** Carla tiene una notificación `thread_reply` y Ana una `comment_reply`, una sola cada una

#### Scenario: Participante previo en una canción

- **WHEN** Carla respondió antes al comentario de Ana en una canción y luego Bruno responde
- **THEN** Carla tiene una notificación `thread_reply` que enlaza al hilo en la página de la canción

#### Scenario: Autora de la raíz que también respondió

- **WHEN** Ana respondió en su propio hilo y luego Bruno responde
- **THEN** Ana recibe solo la `comment_reply`, no además una `thread_reply`
