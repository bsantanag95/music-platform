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
al menos un ítem en un nivel; un cuadro, un campeón) y no está oculta por moderación. SHALL generar una única entrada, con la
fecha de su último cambio y enlace a su página; la de un cuadro SHALL nombrar a su campeón. Las listas normales, los torneos en vivo, las ligas y los enfrentamientos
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

#### Scenario: Cuadro con campeón

- **WHEN** una persona con perfil público termina un cuadro con audiencia `public`
- **THEN** aparece en "Recientes" una sola vez, con el texto de que coronó a su campeón, el título del cuadro y enlace a su página

#### Scenario: Cuadro sin terminar

- **WHEN** un cuadro público está armado o a medias, sin campeón
- **THEN** no aparece en "Recientes"
