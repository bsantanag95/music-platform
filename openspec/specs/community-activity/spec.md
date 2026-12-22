# community-activity Specification

## Purpose

Vitrina pública de actividad de la comunidad en `/{locale}/activity`, accesible con y sin
sesión, enlazada desde la barra general del Header. Sin sesión muestra una única fuente
("Recientes"); con sesión, tres fuentes como pestañas ("Recientes", "Siguiendo", "Tú"),
cada una paginada de forma independiente, con la pestaña y el filtro de tipo en la URL
(`?tab=`, `?kind=`). Junto al feed, un riel de contexto muestra los álbumes con más
conversación de la semana y una invitación a seguir a más gente.
## Requirements
### Requirement: Superficie pública de actividad de la comunidad

El sistema SHALL exponer una vista pública en `/{locale}/activity` para los locales
soportados, accesible **con y sin sesión**, que presenta la actividad reciente de la
comunidad. Sin sesión, la vista SHALL mostrar únicamente la fuente "Recientes", sin
pestañas. Con sesión, la vista SHALL mostrar tres fuentes como **pestañas** con etiquetas
cortas —"Recientes", "Siguiendo" y "Tú" ("Recent", "Following", "You" en inglés)—, con
"Recientes" seleccionada por defecto cuando la URL no indica otra.

Las pestañas SHALL mostrarse en conjunto solo cuando **al menos una** de las tres fuentes
disponibles tenga contenido; cuando ninguna tiene contenido, la vista SHALL mostrar un
estado vacío global localizado en su lugar y SHALL NOT devolver un error ni redirigir. Una
fuente individual sin contenido dentro de las pestañas SHALL mostrar en su propio panel un
estado vacío con acción (ver "Estados vacíos con acción") en vez de ocultar la pestaña.

Las etiquetas de interfaz SHALL respetar el locale activo; los nombres de usuario y los
títulos de catálogo SHALL conservarse sin traducir. La copia en español SHALL usar tuteo de
forma consistente.

#### Scenario: Visita pública sin sesión, sin pestañas

- **WHEN** una persona sin sesión abre `/es/activity` o `/en/activity` y hay actividad
  pública reciente
- **THEN** ve la sección "Recientes" directamente, sin ninguna barra de pestañas

#### Scenario: Visita con sesión, con pestañas

- **WHEN** una persona con sesión abre `/activity` sin parámetros y alguna de las tres
  fuentes tiene contenido
- **THEN** ve una barra de pestañas ("Recientes", "Siguiendo", "Tú") con "Recientes"
  seleccionada

#### Scenario: Una fuente sin contenido muestra un mensaje, no desaparece

- **WHEN** con sesión, una de las tres fuentes no tiene actividad que mostrar
- **THEN** su pestaña sigue visible y, al seleccionarla, su panel muestra un estado vacío
  con una acción en vez de una lista vacía

#### Scenario: Sin recomendación ni popularidad fabricada

- **WHEN** dos personas distintas con sesión abren `/activity`
- **THEN** la pestaña "Recientes" muestra la misma composición para ambas (salvo bloqueos);
  "Siguiendo" y "Tú" difieren según cada una; ninguna fuente ni módulo de la página ordena
  por una métrica que el sistema no recopile realmente

#### Scenario: Superficie completamente vacía

- **WHEN** una persona abre `/activity` y ninguna fuente disponible para ella tiene
  contenido
- **THEN** ve un estado vacío localizado y no un error ni una redirección, y no se muestra
  ninguna barra de pestañas

#### Scenario: Las tres pestañas son alcanzables en móvil

- **WHEN** una persona con sesión abre `/activity` en un viewport de 375px de ancho
- **THEN** las tres pestañas se ven completas sin desplazamiento horizontal; si una
  traducción no cupiera, el borde de la barra se desvanece para indicar que hay más

#### Scenario: El hover no imita la pestaña activa

- **WHEN** el puntero pasa sobre una pestaña no seleccionada
- **THEN** cambia solo el color de su texto; el subrayado queda reservado para la pestaña
  seleccionada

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

### Requirement: Acceso desde la navegación global

El sistema SHALL exponer un enlace a `/activity` en la barra general del Header, junto al
buscador, Explorar y Listas, **con y sin sesión**. El enlace SHALL usar la etiqueta
localizada "Comunidad" ("Community" en inglés), y no "Actividad", que nombra el feed de
seguidos del menú de usuario. El enlace SHALL apuntar a la superficie pública `/activity`,
no a `/me/feed`, y el título de la página `/activity` SHALL usar la misma etiqueta. En el
panel móvil del Header el enlace SHALL vivir en el bloque de barra general.

#### Scenario: Enlace visible para cualquiera

- **WHEN** se renderiza el Header, con o sin sesión
- **THEN** la barra general muestra un enlace "Comunidad" hacia `/activity`

#### Scenario: El enlace no lleva al feed personal

- **WHEN** una persona activa el enlace "Comunidad" del Header
- **THEN** llega a `/activity` y no a `/me/feed`

#### Scenario: Título de la página

- **WHEN** una persona abre `/activity`
- **THEN** el título de la página dice "Comunidad"

### Requirement: Pestaña y filtro en la URL

Con sesión, la pestaña seleccionada SHALL reflejarse en el parámetro `tab` de la URL
(`following` o `you`; sin parámetro, Recientes) y el filtro de tipo en `kind`. Al abrir una
URL con esos parámetros, el servidor SHALL renderizar directamente esa pestaña con ese
filtro. Cambiar de pestaña o de filtro SHALL actualizar la URL sin apilar entradas de
historial. Un `tab` desconocido SHALL tratarse como Recientes y un `kind` que no aplica a la
pestaña SHALL ignorarse, sin error. Sin sesión, `tab` SHALL ignorarse.

#### Scenario: Enlace directo a una pestaña

- **WHEN** una persona con sesión abre `/activity?tab=you`
- **THEN** la página llega renderizada con "Tú" seleccionada, sin mostrar antes Recientes

#### Scenario: Recargar conserva la pestaña y el filtro

- **WHEN** una persona elige "Siguiendo" y el filtro "Reseñas" y recarga la página
- **THEN** sigue viendo "Siguiendo" filtrada por reseñas

#### Scenario: Parámetros desconocidos

- **WHEN** una persona abre `/activity?tab=otra&kind=xyz`
- **THEN** ve Recientes sin filtro, sin error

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

### Requirement: Estados vacíos con acción

Cada panel vacío de `/activity` SHALL mostrar un título, una línea de explicación y una
acción que lleve a algún lugar útil, nunca un mensaje sin salida:

- Un filtro sin resultados SHALL ofrecer "Ver todo", que quita el filtro.
- "Siguiendo" cuando la persona no sigue a nadie, o la gente que sigue no tiene actividad,
  SHALL ofrecer "Descubrir personas" hacia `/users`.
- "Tú" sin actividad SHALL ofrecer "Explorar música" hacia `/explore`.

#### Scenario: No sigue a nadie

- **WHEN** una persona con sesión que no sigue a nadie abre "Siguiendo"
- **THEN** ve una explicación de que ahí aparece la actividad de la gente que sigue y un
  botón "Descubrir personas" que lleva a `/users`

#### Scenario: Filtro sin resultados

- **WHEN** el filtro "Reseñas" de Recientes no tiene entradas
- **THEN** el panel ofrece "Ver todo" y, al activarlo, vuelve a la lista sin filtro

### Requirement: Línea de metadatos legible en cualquier ancho

En las filas de actividad, el autor, el verbo con su ícono, la audiencia y los separadores
SHALL comportarse como unidades indivisibles: un salto de línea SHALL caer solo entre
unidades completas, nunca dejar un separador "·" al final de una línea ni separar un ícono
de su verbo. En anchos menores a `sm`, la fecha relativa SHALL integrarse al final de la
línea de metadato como una unidad más, en lugar de ocupar una columna propia que fuerce el
salto de la línea del autor. La fecha SHALL NOT usar abreviaturas ambiguas (en español, el
estilo corto de `Intl` abrevia mes y año a "m" y "a").

#### Scenario: Fila en móvil

- **WHEN** una fila de "Valoró, reseñó y comentó" se muestra en un viewport de 375px
- **THEN** ninguna línea termina en "·" y el ícono aparece junto al verbo

### Requirement: Bloques de fecha

La lista de `/activity` SHALL agrupar visualmente sus filas bajo encabezados de bloque de
fecha —"Hoy", "Esta semana", "Este mes" y "Antes" ("Today", "This week", "This month",
"Earlier")— calculados respecto del momento de lectura. Un encabezado SHALL aparecer solo
cuando cambia el bloque de la fila siguiente, también al sumar páginas con "cargar más".
Cada fila SHALL conservar su fecha relativa.

#### Scenario: Actividad de distintas épocas

- **WHEN** la lista tiene entradas de hoy, de hace 3 días y de hace 2 meses
- **THEN** aparecen los encabezados "Hoy", "Esta semana" y "Antes", cada uno una sola vez,
  sobre sus filas

#### Scenario: Cargar más continúa el bloque

- **WHEN** la página 2 empieza con entradas del mismo bloque que cerró la página 1
- **THEN** no se repite el encabezado de ese bloque

### Requirement: Tarjeta de reseña

En `/activity`, una entrada de reseña —sola o fusionada con su valoración o comentario—
SHALL presentarse como una tarjeta de lectura: estrellas (si hay valoración), titular de la
reseña (si existe), un extracto del cuerpo plegado a un máximo de 4 líneas y un enlace "Leer
reseña" a la página de la reseña.

La fila de una reseña SHALL tener más peso que una valoración suelta: desde 640 px su carátula SHALL medir 96 px (el doble que la de una
valoración). El titular SHALL mostrarse a 20 px y el extracto en la tipografía de lectura (serif) a 16 px.

#### Scenario: Reseña larga

- **WHEN** "Recientes" incluye una reseña cuyo cuerpo ocupa más de 4 líneas
- **THEN** la tarjeta muestra las primeras líneas y un enlace "Leer reseña" que abre
  `/review/...` de esa reseña

#### Scenario: Reseña junto a una valoración suelta

- **WHEN** en un viewport de 1440 px «Recientes» muestra una reseña seguida de una valoración sin texto
- **THEN** la carátula de la reseña mide 96 px y la de la valoración 48 px, y el titular de la reseña se ve más grande que el título del
  disco valorado

### Requirement: Riel de contexto

Desde un ancho de 1024px, `/activity` SHALL mostrar junto al feed un riel lateral, sin
reducir la columna del feed por debajo de su ancho de lectura. En anchos menores, el riel
SHALL mostrarse después de la lista, salvo los módulos que van dentro del feed (ver más abajo). El riel SHALL contener:

- **"Con más conversación esta semana"**: hasta 5 álbumes con al menos 2 personas distintas
  que, en los últimos 7 días, los valoraron, comentaron (sin contar respuestas) o reseñaron,
  aplicando las mismas reglas de visibilidad que "Recientes" (perfil público, cuenta activa,
  contenido no moderado, sin bloqueo con el lector). Se ordenan por personas distintas, y a
  igualdad por la actividad más reciente. Cada álbum SHALL mostrar su carátula, su título y su
  artista; la cantidad de personas SHALL mostrarse solo desde 5, como en el resto de las cifras
  de comunidad. Si no hay ningún álbum que cumpla el umbral, el módulo SHALL NOT mostrarse y
  SHALL NOT completarse con otros álbumes. El módulo SHALL NOT mostrar quiénes son esas personas.
- **"Sigue a más gente"**: con sesión, solo cuando la persona sigue a menos de 3 usuarios,
  con un enlace a `/users`; sin sesión, una invitación a crear una cuenta que nombra lo que la cuenta permite: valorar con estrellas o con
  un puntaje de 1 a 100, escribir reseñas y comentar discos, y seguir a otras personas.

Por debajo de 1024px, "Con más conversación esta semana" SHALL mostrarse dentro de la lista del panel activo, como una tira horizontal
después de su cuarta fila (o al final de la lista si tiene menos), y SHALL NOT repetirse después de la lista. Sin sesión, la invitación a
crear una cuenta SHALL mostrarse dentro de la lista después de su octava fila (o al final si tiene menos), en una versión compacta, y SHALL
NOT repetirse después de la lista. Desde 1024px ninguno de los dos SHALL aparecer dentro de la lista.

#### Scenario: Álbum con conversación

- **WHEN** cinco personas con perfil público valoraron o reseñaron el mismo álbum en los
  últimos 7 días
- **THEN** el álbum aparece en "Con más conversación esta semana" con "5 personas"

#### Scenario: Cifra chica sin mostrar

- **WHEN** tres personas valoraron el mismo álbum en los últimos 7 días
- **THEN** el álbum aparece en el riel, pero sin la cantidad de personas

#### Scenario: Una sola persona no alcanza

- **WHEN** una sola persona comentó cinco veces un álbum esta semana
- **THEN** ese álbum no aparece en el módulo

#### Scenario: Bloqueo en el riel

- **WHEN** el lector bloqueó a una de las personas que comentaron un álbum
- **THEN** esa persona no cuenta para ese lector, y si el álbum queda por debajo de 2
  personas no aparece

#### Scenario: Persona que ya sigue a mucha gente

- **WHEN** una persona con sesión que sigue a 10 usuarios abre `/activity`
- **THEN** no ve la tarjeta "Sigue a más gente"

#### Scenario: Conversación dentro del feed en el teléfono

- **WHEN** en un viewport de 390px «Recientes» tiene 10 filas y hay álbumes con conversación esta semana
- **THEN** la tira «Con más conversación esta semana» aparece entre la cuarta y la quinta fila, y no se repite después de la lista

#### Scenario: Lista corta

- **WHEN** en un viewport de 390px la lista tiene 2 filas y hay álbumes con conversación
- **THEN** la tira aparece después de la segunda fila

#### Scenario: Invitación dentro del feed sin sesión

- **WHEN** una persona sin sesión recorre «Recientes» en un viewport de 390px
- **THEN** ve la invitación compacta a crear una cuenta después de la octava fila, y no otra vez después de la lista

#### Scenario: Escritorio sin bloques en el feed

- **WHEN** se abre `/activity` en un viewport de 1440px
- **THEN** «Con más conversación» y la invitación están en el riel lateral y no dentro de la lista

#### Scenario: Invitación del riel con beneficios

- **WHEN** una persona sin sesión abre `/activity` en un viewport de 1440px
- **THEN** la tarjeta del riel lista valorar (estrellas o 1 a 100), reseñar y comentar, y seguir a otras personas, con «Crear cuenta»

### Requirement: Cabecera de la página

`/activity` SHALL abrir con una cabecera de página: miga de pan, el título «Comunidad» («Community») y una frase de entrada que
describe la página y aclara que la actividad aparece en orden de llegada. La página SHALL usar el mismo marco ancho que Inicio y Explorar,
y el feed SHALL conservar su ancho de lectura.

Sin sesión, la cabecera SHALL incluir una acción principal «Crear cuenta» hacia `/auth/register` y una secundaria «Iniciar sesión» hacia
`/auth/login`, visibles sin desplazarse en un viewport de 390 × 812 px. Con sesión, la cabecera SHALL NOT mostrar esas acciones.

Sin sesión, la única sección («Recientes») SHALL NOT mostrar un segundo encabezado visible que repita el título de la página; SHALL
conservar un nombre accesible («Recientes»). Con sesión, las pestañas cumplen ese papel y no cambian.

#### Scenario: Invitación en la primera pantalla del teléfono

- **WHEN** una persona sin sesión abre `/es/activity` en un viewport de 390 × 812 px
- **THEN** ve «Crear cuenta» e «Iniciar sesión» en la cabecera de la página sin desplazarse

#### Scenario: Con sesión no hay invitación

- **WHEN** una persona con sesión abre `/activity`
- **THEN** la cabecera muestra título y frase de entrada, sin «Crear cuenta» ni «Iniciar sesión»

#### Scenario: Un solo título visible sin sesión

- **WHEN** una persona sin sesión abre `/activity` y hay actividad pública
- **THEN** el único encabezado visible de la página es «Comunidad» y la lista sigue expuesta a tecnologías de asistencia como la sección
  «Recientes»

#### Scenario: Marco alineado con la cabecera global

- **WHEN** se abre `/activity` en un viewport de 1440 px
- **THEN** el contenido usa el marco de 88rem de Inicio y Explorar, y la columna del feed no supera su ancho de lectura

### Requirement: Corridas plegadas como estante de carátulas

En `/activity`, una corrida plegada del feed cuyos elementos tienen un objetivo de catálogo (valoraciones, escuchas, favoritos, altas de
colección y «En tu búsqueda») SHALL mostrarse como un estante: cada elemento con su carátula (o el disco de reserva si no la tiene), su
título enlazado y, si es una valoración, la nota en la forma compacta (`★ 4,5`, o `★ 86/100` con puntaje detallado). El estante SHALL
mostrar como máximo 4 elementos; si la corrida tiene más, SHALL agregar «y N más» hacia el perfil del autor. La línea de metadato (autor,
verbo y fecha) SHALL conservarse sobre el estante. Las corridas de «seguir a un usuario» y «seguir a un artista» SHALL conservar la lista de
texto. Fuera de `/activity` la corrida plegada SHALL NOT cambiar.

#### Scenario: Valoraciones agrupadas con carátula

- **WHEN** «Recientes» pliega 4 valoraciones de una misma persona, una de ellas con puntaje 86
- **THEN** la fila muestra «valoró 4 discos» y debajo 4 carátulas con su título, una con `★ 86/100` y las demás con `★` y su nota en
  estrellas

#### Scenario: Más de cuatro elementos

- **WHEN** una corrida plegada tiene 6 valoraciones
- **THEN** el estante muestra 4 y un enlace «y 2 más» al perfil del autor

#### Scenario: Sin carátula

- **WHEN** un elemento del estante es una canción o un disco sin carátula
- **THEN** su lugar muestra el disco de reserva, con el mismo tamaño que las carátulas

#### Scenario: /me/feed sin cambios

- **WHEN** `/me/feed` pliega 3 valoraciones de una persona
- **THEN** se muestran como hoy, en una línea de texto con la nota compacta entre paréntesis

### Requirement: Lectura de la actividad

En `/activity`, el cuerpo de los comentarios y de las notas de escucha SHALL mostrarse en la tipografía de lectura (serif) a 16 px como
mínimo. La línea de metadato (autor, verbo, tema y fecha) SHALL mostrarse a 13 px y los encabezados de bloque de fecha a 12 px como mínimo.
Fuera de `/activity` estos tamaños SHALL NOT cambiar.

#### Scenario: Comentario legible

- **WHEN** «Recientes» muestra un comentario de dos líneas
- **THEN** el texto del comentario se ve en serif a 16 px, con su borde a la izquierda

#### Scenario: Metadato en el teléfono

- **WHEN** se abre `/activity` en un viewport de 390 px
- **THEN** ninguna línea de metadato ni encabezado de fecha baja de 12 px y ninguna línea termina en «·»

### Requirement: Riel con sesión nunca vacío

Con sesión, cuando la persona sigue a 3 o más usuarios, el riel de `/activity` SHALL mostrar «Gente que sigues» («People you follow»): hasta
6 de esas personas con su avatar y su nombre, cada una enlazada a su perfil, el total de personas seguidas y un enlace «Ver su actividad»
a la pestaña «Siguiendo» (`/activity?tab=following`). Con menos de 3 seguidos SHALL mostrarse «Sigue a más gente» en su lugar. Así, con
sesión, el riel SHALL tener siempre al menos un módulo, y por debajo de 1024px ese módulo SHALL mostrarse después de la lista.

Desde 1280px el riel SHALL medir 360px y la columna del feed SHALL poder crecer hasta 52rem.

#### Scenario: Sigue a muchas personas y no hay conversación

- **WHEN** una persona con sesión que sigue a 10 usuarios abre `/activity` y ningún disco tiene conversación esta semana
- **THEN** el riel muestra «Gente que sigues» con 6 personas, «10 personas» y «Ver su actividad» hacia `/activity?tab=following`

#### Scenario: Sigue a pocas personas

- **WHEN** una persona con sesión que sigue a 2 usuarios abre `/activity`
- **THEN** el riel muestra «Sigue a más gente» y no «Gente que sigues»

#### Scenario: Sin sesión

- **WHEN** una persona sin sesión abre `/activity`
- **THEN** el riel no muestra «Gente que sigues»

### Requirement: Paginación por cursor de "Recientes" y "Tú"

`GET /api/activity/recent` (fuente "Recientes") y `GET /api/me/recent-activity` (fuente "Tú" y "Tu rastro reciente" de
Inicio) SHALL paginar por cursor: la primera página se pide sin `cursor` y cada página siguiente con el `nextCursor` de la
anterior, y la respuesta SHALL tener la forma `{ entries, pageSize, nextCursor, hasNext }`. El cursor SHALL ser opaco para
el cliente. Recorrer las páginas siguiendo `nextCursor` SHALL devolver cada entrada exactamente una vez, de la más reciente
a la más antigua, sin importar cómo se repartan las entradas entre las fuentes que componen la lista (valoraciones,
comentarios, reseñas, escuchas y demás), con o sin filtro de tipo. `nextCursor` SHALL ser `null` en la última página. Un
cursor que no fue emitido por el sistema o un tamaño de página fuera de rango SHALL responder `400` con código
`VALIDATION_ERROR`.

#### Scenario: "Cargar más" recorre toda la actividad reciente

- **WHEN** una persona abre "Recientes" con el filtro de valoraciones y pulsa "cargar más" hasta que no quedan más
- **THEN** ve todas las valoraciones visibles de perfiles públicos exactamente una vez, de la más reciente a la más antigua

#### Scenario: "Cargar más" en el rastro propio

- **WHEN** una persona con sesión abre la pestaña "Tú" y pulsa "cargar más" hasta que no quedan más
- **THEN** ve toda su actividad propia exactamente una vez, aunque una sola fuente (por ejemplo, sus valoraciones) tenga
  más entradas que una página

#### Scenario: Cursor inválido

- **WHEN** un cliente pide `GET /api/activity/recent?cursor=xyz`
- **THEN** recibe `400` con `{ error, code: "VALIDATION_ERROR" }`

