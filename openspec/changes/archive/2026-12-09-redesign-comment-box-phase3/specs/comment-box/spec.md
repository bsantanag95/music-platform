## ADDED Requirements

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
