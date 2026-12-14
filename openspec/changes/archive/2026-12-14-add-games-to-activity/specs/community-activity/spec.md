## MODIFIED Requirements

### Requirement: Fuente "Recientes"

La vista `/activity` SHALL mostrar una fuente "Recientes" con ratings vigentes,
comentarios, reseñas de álbum y Láminas públicas (tier lists, Tops y cuadros) de cualquier usuario con perfil `public`, en orden
cronológico descendente, paginada. Los comentarios y reseñas ocultos por moderación SHALL NOT
aparecer. La fuente SHALL excluir bloqueos en cualquier
dirección cuando hay sesión. Cada entrada SHALL mostrar autor (con enlace a su perfil),
tipo de actividad, objetivo (con carátula cuando exista y enlace a su página de catálogo),
fecha relativa y, para comentarios y reseñas, un fragmento del cuerpo. La fuente SHALL ser
accesible sin sesión y SHALL poder paginarse con una acción de "cargar más".

Una Lámina SHALL aparecer solo si su audiencia es `public`, tiene algo que mostrar (un Top, al menos un puesto; una tier list,
al menos un ítem en un nivel; un cuadro, siempre) y no está oculta por moderación. SHALL generar una única entrada, con la
fecha de su último cambio y enlace a su página. Las listas normales, los torneos en vivo, las ligas y los enfrentamientos
SHALL NOT aparecer en esta fuente.

La fuente SHALL poder filtrarse por tipo —valoraciones, comentarios, reseñas o Láminas— y
`GET /api/activity/recent` SHALL aceptar un parámetro opcional `kind` con los valores
`rating`, `comment`, `review` o `list` (Láminas). Sin `kind`, la respuesta SHALL incluir todos esos tipos; con un valor fuera de esa lista, el endpoint SHALL responder `400 VALIDATION_ERROR`.

#### Scenario: Actividad reciente con y sin sesión

- **WHEN** una persona con o sin sesión abre `/activity` y hay actividad pública reciente
- **THEN** "Recientes" la muestra en orden cronológico descendente, con autor, tipo,
  objetivo y fecha relativa

#### Scenario: Incluye reseñas de álbum

- **WHEN** un usuario con perfil público publica una reseña de álbum
- **THEN** esa reseña aparece en "Recientes" con su título (si tiene) y un fragmento del
  cuerpo

#### Scenario: Exclusión por bloqueo

- **WHEN** existe un bloqueo en cualquier dirección entre el lector con sesión y el autor
  de una entrada
- **THEN** esa entrada no aparece en "Recientes" para ese lector

#### Scenario: Contenido oculto por moderación

- **WHEN** un moderador oculta un comentario o una reseña de un usuario con perfil público
- **THEN** deja de aparecer en "Recientes", con o sin filtro de tipo, y vuelve si se restaura

#### Scenario: Filtro por tipo

- **WHEN** una persona abre `/activity?kind=review`
- **THEN** "Recientes" muestra solo reseñas, y "cargar más" sigue trayendo solo reseñas

#### Scenario: Valor de kind inválido en la API

- **WHEN** un cliente pide `GET /api/activity/recent?kind=listen`
- **THEN** recibe `400` con `{ error, code: "VALIDATION_ERROR" }`

#### Scenario: Tier list pública

- **WHEN** una persona con perfil público tiene una tier list con audiencia `public` y algún ítem en un nivel
- **THEN** aparece en "Recientes" una sola vez, con su tipo, su título y enlace a su página

#### Scenario: Lámina que no es pública

- **WHEN** una tier list, un Top o un cuadro tiene audiencia `private` o `followers`, o está oculto por moderación
- **THEN** no aparece en "Recientes" para nadie, tampoco para quien lo armó

#### Scenario: Se hace pública después

- **WHEN** alguien cambia a `public` la audiencia de una tier list armada semanas antes
- **THEN** aparece en "Recientes" con la fecha de ese cambio

#### Scenario: Inicio no cambia

- **WHEN** se publican Láminas nuevas
- **THEN** el bloque de actividad de la comunidad de Inicio sigue mostrando solo valoraciones, comentarios y reseñas

### Requirement: Fuente "De la gente que seguís"

La vista `/activity` SHALL mostrar, **solo cuando hay sesión**, una fuente con la etiqueta
"Siguiendo" ("Following") y el mismo feed de actividad de usuarios seguidos que expone
`activity-feed` en `/me/feed`. La fuente SHALL poder filtrarse por tipo con los valores que
ya acepta `GET /api/me/feed` que se ofrecen en la página: reseñas, comentarios, valoraciones,
escuchas, listas y torneos. Para un lector anónimo esta fuente SHALL NOT estar disponible. La fuente
SHALL poder paginarse independientemente de las otras dos.

#### Scenario: Actividad de gente que sigo

- **WHEN** un usuario con sesión que sigue a otras personas abre la pestaña "Siguiendo"
- **THEN** ve la actividad visible reciente de esas personas, de la más reciente a la más
  antigua

#### Scenario: Filtro por tipo en Siguiendo

- **WHEN** un usuario con sesión abre `/activity?tab=following&kind=listen`
- **THEN** ve solo las escuchas de la gente que sigue

#### Scenario: No disponible para visitantes anónimos

- **WHEN** una persona sin sesión abre `/activity`
- **THEN** no existe la pestaña "Siguiendo"

#### Scenario: Filtro de torneos en Siguiendo

- **WHEN** un usuario con sesión abre `/activity?tab=following&kind=game`
- **THEN** ve solo los torneos en vivo y las ligas que creó la gente que sigue

### Requirement: Fuente "Tu actividad"

La vista `/activity` SHALL mostrar, **solo cuando hay sesión**, una fuente con la etiqueta
"Tú" ("You") y el rastro de actividad propia del lector, sin filtros: escuchas, ratings, comentarios,
reseñas, seguimientos, altas en la colección y en la búsqueda, Caminos, listas, Láminas (tier lists, Tops y cuadros) y los
torneos en vivo y ligas que creó. Las listas y Láminas SHALL incluirse con cualquier audiencia y mostrarla; una Lámina sin
nada que mostrar SHALL NOT aparecer. Lo oculto por moderación SHALL NOT aparecer entre las listas, Láminas, torneos en vivo y
ligas. Los textos de las Láminas, torneos en vivo y ligas SHALL nombrar el tipo, en la misma forma sin sujeto que el resto de la pestaña; una Lámina se dice que se «armó», no que se «publicó». Los enfrentamientos
sueltos SHALL NOT aparecer. En `/activity`, cada
entrada SHALL presentarse con la misma anatomía que las otras pestañas —carátula del objetivo
a la izquierda, sin autor— y la valoración SHALL ocupar siempre la misma posición, sin
depender del largo del título. Para un lector anónimo esta fuente SHALL NOT estar disponible.
La fuente SHALL poder paginarse independientemente de las otras dos.

#### Scenario: Actividad propia

- **WHEN** un usuario con sesión con actividad propia abre la pestaña "Tú"
- **THEN** ve su propio rastro de actividad, de la más reciente a la más antigua, con la
  carátula de cada objetivo

#### Scenario: Posición estable de la nota

- **WHEN** el rastro propio incluye una valoración de un título corto y otra de un título que
  ocupa varias líneas
- **THEN** en ambas la nota aparece en la misma posición relativa al título

#### Scenario: No disponible para visitantes anónimos

- **WHEN** una persona sin sesión abre `/activity`
- **THEN** no existe la pestaña "Tú"

#### Scenario: Tier list privada propia

- **WHEN** un usuario arma una tier list en «Solo yo» con algún ítem en un nivel y abre la pestaña "Tú"
- **THEN** la ve con su tipo, su título y su audiencia, y nadie más la ve en su actividad

#### Scenario: Torneo en vivo propio

- **WHEN** un usuario crea un torneo en vivo o una liga y abre la pestaña "Tú"
- **THEN** ve una entrada con la fecha de creación y enlace a su página

#### Scenario: «Última vez» de Inicio no se altera

- **WHEN** las diez actividades más recientes de una persona son Láminas, listas o torneos y antes tiene una valoración
- **THEN** Inicio sigue mostrando esa valoración en «Última vez» y no trata la cuenta como nueva

### Requirement: Filtros por tipo en chips

Las pestañas "Recientes" y "Siguiendo" SHALL ofrecer, sobre la lista, una fila de chips de
filtro con "Todo" seleccionado por defecto. En Recientes: Todo, Reseñas, Comentarios,
Valoraciones y «Tier lists y tops» (`kind=list`). En Siguiendo: Todo, Reseñas, Comentarios, Valoraciones, Escuchas, Listas y
Torneos (`kind=game`). "Tú" SHALL NOT mostrar chips. Los chips
SHALL exponer su estado seleccionado a tecnologías de asistencia y, en móvil, SHALL poder
desplazarse en una sola fila sin desbordar la página.

En `/activity`, por debajo de 1024 px, la fila de chips SHALL quedar fija bajo la cabecera global mientras se recorre la lista de su
panel, y cuando la fila desborda y no se llegó a su final, su borde derecho SHALL desvanecerse para indicar que hay más chips. Este
comportamiento SHALL NOT aplicarse a los chips de `/me/feed`.

#### Scenario: Elegir un filtro

- **WHEN** en Recientes una persona toca "Comentarios"
- **THEN** la lista muestra solo comentarios y el chip queda marcado como seleccionado

#### Scenario: Volver a todo

- **WHEN** con un filtro activo la persona toca "Todo"
- **THEN** la lista vuelve a mostrar todos los tipos de esa pestaña y `kind` sale de la URL

#### Scenario: Chips a mano en el teléfono

- **WHEN** en un viewport de 390 px una persona baja por la lista de Recientes
- **THEN** la fila de chips sigue visible justo debajo de la cabecera global hasta que termina la lista

#### Scenario: Pista de que hay más chips

- **WHEN** en un viewport de 375 px la fila de chips no entra completa
- **THEN** su borde derecho se desvanece y, al desplazarla hasta el final, el desvanecido desaparece
