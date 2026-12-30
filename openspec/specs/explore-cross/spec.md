# explore-cross Specification

## Purpose
El cruce de género y década que abre `/explore`: la persona elige una familia de sonido y una década y ve ahí mismo cinco discos
de esa combinación. Define cómo se eligen los discos, qué pasa con las combinaciones con pocos discos, la dirección
compartible, el salto al azar y la lectura por API. Es un descubrimiento por reglas, igual para todo el mundo.
## Requirements
### Requirement: Cruce de género y década

La portada de `/{locale}/explore` SHALL abrir con un **cruce** (ancla `generos`): un selector con todas las familias de sonido que tienen álbumes, en
el orden de la taxonomía y con la foto de un artista y su nombre escrito; un selector de épocas con "Todas" y cada década desde la más reciente hasta
1950; y hasta cinco discos del cruce elegido. El título principal de la página SHALL nombrar el cruce ("Explora Rock de los años 70", "Explora Jazz de
todas las épocas"). Elegir un sonido o una época SHALL cambiar los discos y el título sin salir de la página, y el cambio SHALL anunciarse a los
lectores de pantalla. Bajo los discos SHALL haber un enlace al listado completo del cruce y otro a la página de géneros de la A a la Z (capacidad `genre-index`) y, al final del selector de épocas, un desplegable "Antes de
1950" con un enlace al listado de cada década anterior con álbumes. El cruce SHALL NOT mostrar cifras de álbumes. Los créditos de las fotos mostradas
SHALL ofrecerse en un desplegable, con autor, licencia y enlace al archivo. Si los cruces no están disponibles, la portada SHALL omitirlo, SHALL
titularse "Explorar", SHALL conservar el enlace a la página de géneros y SHALL mostrar el resto de sus secciones.

#### Scenario: Elegir género y década

- **WHEN** una persona elige Metal y luego 1980s
- **THEN** ve hasta cinco discos de metal de los años 80 y el título "Explora Metal de los años 80", sin salir de la página

#### Scenario: Listado completo

- **WHEN** el cruce es Metal y 1980s y la persona activa "Ver todos los discos de Metal de los años 80"
- **THEN** llega a `/explore?familia=metal&decada=1980`

#### Scenario: Listado de todas las épocas

- **WHEN** el cruce es Jazz y "Todas" y la persona activa el enlace al listado
- **THEN** llega a `/explore?familia=jazz`

#### Scenario: Décadas anteriores a 1950

- **WHEN** hay álbumes de los años 30 y 40 y la persona abre "Antes de 1950"
- **THEN** ve un enlace a cada una de esas décadas, sin cifras

#### Scenario: Cruces no disponibles

- **WHEN** falla la lectura de los cruces
- **THEN** la portada se titula "Explorar" y muestra las demás secciones, y la visita siguiente vuelve a intentarlo

#### Scenario: Teléfono

- **WHEN** se abre la portada a 390 px
- **THEN** los selectores se desplazan en horizontal con la opción elegida a la vista, y la página no se desborda

#### Scenario: Género que no es un sonido del cruce

- **WHEN** una persona busca krautrock y activa «Géneros de la A a la Z» bajo los discos
- **THEN** llega a `/genres`, donde puede buscarlo por su nombre

### Requirement: Selección de discos del cruce

Un cruce SHALL mostrar solo discos de estudio ya publicados, con carátula no retirada, cuyo año cae en la época elegida y que tienen un género de la
familia entre sus **tres primeros** géneros efectivos. SHALL mostrar como máximo dos discos por artista principal, con el primero de cada artista antes
que el segundo de cualquiera, y dentro de eso SHALL ordenarse por la señal de calidad de las colecciones, con desempate por identificador. La selección
SHALL ser la misma para todas las personas y estable mientras no cambien los datos.

#### Scenario: Género secundario

- **WHEN** un disco tiene su único género de Clásica en el séptimo lugar
- **THEN** no aparece en ningún cruce de Clásica

#### Scenario: Un artista con muchos discos

- **WHEN** un artista tiene nueve discos en un cruce con otros tres artistas
- **THEN** el cruce muestra primero un disco de cada artista y como máximo dos de él

#### Scenario: Disco por salir

- **WHEN** un disco tiene fecha posterior a hoy
- **THEN** no aparece en el cruce

#### Scenario: Carátula retirada

- **WHEN** se retira la carátula de un disco que estaba en un cruce
- **THEN** la siguiente vez que se sirve ese cruce el disco no aparece

### Requirement: Cruces con pocos discos

Una década SHALL poder elegirse para un sonido solo si su cruce tiene al menos **tres** discos. Las demás SHALL verse apagadas, no ser enlaces y
comunicar su estado a los lectores de pantalla. "Todas" SHALL poder elegirse siempre. Al cambiar de sonido, la década elegida SHALL conservarse si su
cruce puede elegirse; si no, el cruce SHALL pasar a "Todas".

#### Scenario: Década sin discos suficientes

- **WHEN** el sonido elegido es Hip hop y su cruce con los años 60 no tiene discos
- **THEN** "1960s" se ve apagada y no se puede elegir

#### Scenario: Cambio de sonido que conserva la década

- **WHEN** el cruce es Rock y 1970s, y la persona elige Jazz, que tiene cinco discos de los años 70
- **THEN** el cruce pasa a Jazz y 1970s

#### Scenario: Cambio de sonido sin esa década

- **WHEN** el cruce es Rock y 1970s, y la persona elige Hip hop, sin discos suficientes de los años 70
- **THEN** el cruce pasa a Hip hop y "Todas"

#### Scenario: Sonido con pocos discos

- **WHEN** un sonido tiene dos discos que cumplen las reglas en total
- **THEN** aparece en el selector, "Todas" muestra esos dos y el enlace al listado completo sigue disponible

### Requirement: Dirección del cruce

El cruce elegido SHALL reflejarse en la dirección como `?cruce=<familia>-<década>` o, con todas las épocas, `?cruce=<familia>`, y abrir esa dirección
SHALL mostrar ese cruce. Las opciones de los selectores SHALL ser enlaces a esas direcciones y funcionar sin JavaScript. Cambiar de cruce SHALL NOT
añadir pasos al historial del navegador. Un valor desconocido, o un cruce que no puede elegirse, SHALL mostrar el cruce del día. Sin parámetro, la
portada SHALL abrir con el **cruce del día**: uno de cinco discos, el mismo para todas las personas durante un día UTC. Si la dirección trae un
listado de Explorar, `cruce` SHALL ignorarse. La dirección canónica de la portada SHALL NOT incluir `cruce`.

#### Scenario: Compartir un cruce

- **WHEN** una persona abre `/es/explore?cruce=hip-hop-1990` y ese cruce puede elegirse
- **THEN** la portada abre con "Explora Hip hop de los años 90"

#### Scenario: Volver desde un disco

- **WHEN** una persona elige un cruce, abre uno de sus discos y vuelve atrás
- **THEN** la portada muestra el cruce que había elegido

#### Scenario: Sin JavaScript

- **WHEN** la portada se carga sin JavaScript y la persona elige un sonido
- **THEN** la página se recarga con ese cruce

#### Scenario: Valor inválido

- **WHEN** la dirección es `/explore?cruce=inexistente-1970`
- **THEN** la portada muestra el cruce del día, sin error

#### Scenario: Mismo cruce para todas las personas

- **WHEN** dos personas abren `/explore` el mismo día UTC sin parámetros
- **THEN** ven el mismo cruce, con o sin sesión

### Requirement: Salto al azar

La portada SHALL ofrecer "Sorpréndeme", que muestra al azar otro cruce de cinco discos distinto del actual y mueve los selectores hasta lo elegido. La
elección SHALL NOT depender de la actividad de la persona. Sin JavaScript SHALL funcionar como un enlace. Con menos de dos cruces de cinco discos SHALL
omitirse.

#### Scenario: Sorpresa

- **WHEN** el cruce es Rock y 1970s y la persona activa "Sorpréndeme"
- **THEN** ve otro cruce con cinco discos, con el título y los selectores al día

#### Scenario: Catálogo pequeño

- **WHEN** solo un cruce tiene cinco discos
- **THEN** "Sorpréndeme" no aparece

### Requirement: Lectura de un cruce por API

El sistema SHALL exponer `GET /api/explore/cross` sin sesión, con `sound` obligatorio y `decade` opcional, que devuelve hasta cinco discos del cruce. Una
familia que no es de sonido o una década inválida SHALL responder `400 VALIDATION_ERROR`; un cruce válido sin discos SHALL responder una lista vacía.
Mientras se carga un cruce, la portada SHALL mantener los discos anteriores a la vista; si la lectura falla, SHALL conservarlos con su título y ofrecer
reintentar.

#### Scenario: Cruce válido

- **WHEN** se pide `GET /api/explore/cross?sound=rock&decade=1970`
- **THEN** responde hasta cinco discos, los mismos que muestra la portada en ese cruce

#### Scenario: Parámetros inválidos

- **WHEN** se pide el cruce con `sound=korean` o con `decade=1975`
- **THEN** responde `400` con el código `VALIDATION_ERROR`

#### Scenario: Fallo de red

- **WHEN** la persona elige un cruce y la lectura falla
- **THEN** siguen a la vista los discos y el título anteriores, con un aviso y la opción de reintentar

