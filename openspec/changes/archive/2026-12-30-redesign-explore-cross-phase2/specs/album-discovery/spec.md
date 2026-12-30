## RENAMED Requirements

- FROM: `### Requirement: Sección Popular ahora`
- TO: `### Requirement: Sección de la comunidad en Explorar`

## MODIFIED Requirements

### Requirement: Portada de Explorar con el catálogo primero

El sistema SHALL exponer una vista pública en `/{locale}/explore` para los locales
soportados, accesible con y sin sesión, que presenta el descubrimiento de álbumes. La vista
SHALL componer, en este orden, las secciones que tengan contenido:

1. Cruce de género y década (capacidad `explore-cross`)
2. Escenas
3. Colecciones
4. Lo que mueve a la comunidad (Álbumes, Artistas, Canciones y Mejor valorados)
5. Lanzamientos (Novedades y Próximos lanzamientos)
6. Premios y Salones de la Fama

Colecciones SHALL ser **una sola sección**, con un único orden, un único tope y un único enlace "Ver todas" a la
página de colecciones: la vista SHALL NOT separar las colecciones curadas de las generadas por plantilla, porque la
forma en que se mantiene una colección no es información para quien mira. El catálogo SHALL ir antes que los rankings: el
cruce y las escenas abren la página. Novedades y Próximos lanzamientos SHALL ser **las dos partes de una sola sección Lanzamientos** (ancla
`lanzamientos`), cada parte con su propio listado completo. Los rankings de la comunidad
SHALL ser **una sola sección** con pestañas. **Cada regla SHALL aparecer una sola vez**: la portada SHALL NOT mostrar una colección generada cuya regla sea la de
otra de sus secciones. Premios y Salones de la Fama SHALL ser **las dos partes de una sola sección** (ancla `premios`). Premios SHALL mostrar una entrada por premio competitivo, con su ceremonia más reciente y su
ganador destacado **como texto**, enlazada a su página de ceremonia, y un enlace al hub de premios (capacidad `music-awards`). La parte de los
salones SHALL mostrar la última clase cerrada de cada salón de la fama, sin mezclar sus incorporaciones con los ganadores. Con una sola de las dos partes, la
sección SHALL ocupar todo el ancho y llevar el nombre de esa parte. El descubrimiento SHALL ser editorial y por reglas: SHALL
NOT usar recomendación algorítmica ni personalización por afinidad. La vista SHALL centrarse en
álbumes; la única sección que muestra artistas y canciones SHALL ser la de la comunidad, con sus pestañas,
y la vista SHALL NOT ofrecer listas como objetivo de descubrimiento.

#### Scenario: Visita pública

- **WHEN** una persona con o sin sesión abre `/es/explore` o `/en/explore`
- **THEN** ve las secciones de descubrimiento de álbumes con las etiquetas de interfaz en
  el locale activo y los datos musicales sin traducir

#### Scenario: Sección sin contenido se omite

- **WHEN** una sección de la vista no tiene contenido que mostrar
- **THEN** esa sección no se renderiza — la vista se compone solo con las que sí tienen
  contenido, sin huecos ni mensajes de "vacío"

#### Scenario: Sin recomendación personalizada

- **WHEN** dos usuarios distintos con sesión abren `/explore`
- **THEN** ambos ven la misma composición: el contenido no depende de a quién siguen ni de
  su actividad

#### Scenario: Sección Premios

- **WHEN** hay ceremonias de premios cargadas
- **THEN** `/explore` muestra, después de Lanzamientos, la parte Premios con una fila por cada premio, con su ceremonia más reciente y su
  ganador destacado como texto, sin carátula, y un enlace a `/awards`; sin ceremonias, esa parte se omite

#### Scenario: Premios de varios premios

- **WHEN** hay cargadas ceremonias de cinco premios, tres de ellas de febrero
- **THEN** la parte Premios muestra cinco entradas, una por premio, de la ceremonia más reciente a la más antigua, y ningún premio queda fuera por haber
  otros con ceremonias más recientes

#### Scenario: Sección Salón de la Fama

- **WHEN** hay una clase cerrada de un salón de la fama cargada
- **THEN** `/explore` muestra, en la última sección y junto a Premios, la parte de los salones con la última clase de cada uno y un enlace a
  todas las clases; sin clases cerradas, esa parte se omite

#### Scenario: Premios sin salones de la fama

- **WHEN** hay cargados premios competitivos y un salón de la fama
- **THEN** la parte Premios muestra una entrada por cada premio competitivo y ninguna del salón

#### Scenario: Lanzamientos en una sola sección

- **WHEN** hay novedades y próximos lanzamientos
- **THEN** `/explore` muestra una sola sección Lanzamientos, después de la de la comunidad, con Novedades y Próximos
  lanzamientos como sus dos partes

#### Scenario: El catálogo abre la página

- **WHEN** `/explore` renderiza todas sus secciones
- **THEN** el cruce de género y década es la primera y Escenas la segunda, antes de Colecciones y de la sección de la comunidad

#### Scenario: La comunidad después de Colecciones

- **WHEN** `/explore` renderiza Colecciones y la sección de la comunidad
- **THEN** «Lo que mueve a la comunidad» va justo después de Colecciones, y no hay una sección Mejor valorados aparte

#### Scenario: Seis secciones

- **WHEN** todas las secciones tienen contenido
- **THEN** la portada muestra, en este orden, el cruce, Escenas, Colecciones, Lo que mueve a la comunidad, Lanzamientos y Premios y Salones de la Fama

#### Scenario: Solo premios

- **WHEN** hay ceremonias cargadas y ningún salón con una clase cerrada
- **THEN** la última sección se titula "Premios" y ocupa todo el ancho

### Requirement: Navegación rápida de Explorar

La vista `/explore` SHALL mostrar, después del cruce de género y década, una fila de enlaces ("En esta página") con un enlace por cada
sección que se renderiza, en el mismo orden de la página, cada uno hacia el ancla de su sección: `generos` (el
cruce), `escenas`, `colecciones`, `comunidad`, `lanzamientos` y `premios`. Las anclas anteriores SHALL
seguir llevando a su contenido: `decadas` al cruce, `popular` y `mejor-valorados` a la sección de la comunidad, y `salon-de-la-fama` a la parte de los salones. La fila SHALL NOT
enlazar a una sección omitida y SHALL omitirse por completo cuando se rendericen menos de 4 secciones. La fila SHALL
quedar fija bajo la cabecera global mientras se recorre la portada, sin tapar el título de la sección a la que se salta, y SHALL
marcar como actual (`aria-current`) el enlace de la sección que está a la vista. Sin JavaScript, la fila SHALL seguir funcionando como
enlaces a las anclas, sin sección marcada. En pantallas angostas la fila SHALL desplazarse en horizontal y SHALL mantener visible el
enlace marcado. Las etiquetas SHALL ser cortas y estar en el locale activo.

#### Scenario: Fila con todas las secciones

- **WHEN** `/es/explore` renderiza las 6 secciones
- **THEN** la fila muestra "Género y década, Escenas, Colecciones, Comunidad, Lanzamientos, Premios", cada una enlazada a su ancla

#### Scenario: Sección omitida

- **WHEN** Novedades y Próximos lanzamientos no tienen contenido
- **THEN** la sección Lanzamientos no se renderiza, la fila no la incluye y ninguno de sus enlaces apunta a un ancla inexistente

#### Scenario: Lanzamientos con una sola parte

- **WHEN** solo hay próximos lanzamientos
- **THEN** la fila incluye "Lanzamientos" y su enlace lleva a la sección, que muestra solo esa parte

#### Scenario: Pocas secciones

- **WHEN** `/explore` renderiza solo 3 secciones
- **THEN** la fila de navegación rápida no aparece

#### Scenario: Salto a una sección

- **WHEN** una persona activa "Premios" en la fila
- **THEN** la página se desplaza a la sección Premios sin que el encabezado global ni la fila fija tapen su título

#### Scenario: La fila acompaña al bajar

- **WHEN** una persona baja hasta la sección Colecciones
- **THEN** la fila sigue visible bajo la cabecera global y el enlace "Colecciones" está marcado como actual

#### Scenario: Sin JavaScript

- **WHEN** la portada de Explorar se carga sin JavaScript
- **THEN** la fila muestra los enlaces a las anclas y ninguno aparece marcado

#### Scenario: Ancla anterior de décadas

- **WHEN** una persona abre un enlace guardado a `/explore#decadas`
- **THEN** la página se sitúa en el cruce de género y década

#### Scenario: Solo salones

- **WHEN** hay salones con clases cerradas y ningún premio cargado
- **THEN** la última entrada de la fila dice "Salón de la Fama" o "Salones de la Fama", según cuántos haya, y lleva a `#premios`

#### Scenario: Ancla anterior de los salones

- **WHEN** una persona abre un enlace guardado a `/explore#salon-de-la-fama`
- **THEN** la página se sitúa en la parte de los salones, dentro de la última sección

### Requirement: Colecciones destacadas

La vista `/explore` SHALL mostrar las colecciones destacadas en **una sola sección**, con las filas **vigentes** de
`user_list_featured` (`starts_at` pasado y `expires_at` nulo o futuro) cuya lista sea pública, visible y de álbumes,
sin distinguir el origen: las curadas a mano (`source='curated'`, de listas oficiales no retiradas) y las generadas
por plantilla (`source='template'`) SHALL compartir la sección, el orden y el tope.

La sección SHALL dejar fuera las colecciones generadas por una plantilla cuya regla ya tiene su propia sección en la portada: `new-releases`,
`upcoming`, `top-rated-quarter`, `popular-month` y `grammy-winners`. Cada plantilla SHALL declarar ese dato en su registro, y la exclusión SHALL aplicarse
**antes** del tope. Una colección curada SHALL NOT excluirse por su familia. Las excluidas SHALL seguir en la página de colecciones, en su archivo y en Inicio.

La sección SHALL ordenarse por `weight` descendente y, a igualdad, por `rank` ascendente, con un máximo de **6 tarjetas**, y
SHALL mostrarse siempre que exista al menos una colección vigente. Cada colección SHALL presentarse con su título, la
etiqueta de su familia, su conteo de ítems y sus carátulas disponibles, y SHALL enlazar a su página de detalle. La
sección SHALL ofrecer un enlace "Ver todas" a la página de colecciones, donde están las demás.

Desde un ancho de escritorio (`lg`) las colecciones SHALL formar un **mosaico** sin desplazamiento, la misma forma que en
Inicio: con 6, la primera como **destacada** (dos columnas y dos filas, hasta ocho carátulas y su descripción), cuatro
medianas (pila de fundas, sin descripción) y la sexta a lo ancho con su descripción y una tira de carátulas; con 5, la
destacada y cuatro medianas; con 4 o menos, una fila de medianas. Un mosaico no esconde tarjetas detrás de un
desplazamiento que nadie garantiza hacer, así que SHALL NOT llevar controles anterior y siguiente. Por debajo de `lg` las
mismas tarjetas SHALL formar una fila con desplazamiento horizontal por gesto táctil nativo, con `scroll-snap` y la
siguiente tarjeta asomando, sin controles. Cada tarjeta SHALL llevar la etiqueta de su familia como sello. La tarjeta SHALL
NOT indicar si la colección se armó a mano o por plantilla.

#### Scenario: Con colecciones sembradas

- **WHEN** existen filas curadas y filas generadas vigentes de plantillas sin sección propia
- **THEN** `/explore` muestra una sola sección "Colecciones" con las dos clases mezcladas, ordenadas por peso y rank, sin
  rótulo que distinga su origen

#### Scenario: Colección vencida

- **WHEN** una fila de `user_list_featured` tiene `expires_at` en el pasado
- **THEN** su colección no aparece en la sección

#### Scenario: Tope de tarjetas

- **WHEN** hay más de 6 colecciones vigentes que la portada puede mostrar
- **THEN** la sección muestra solo las 6 primeras según el orden definido, y "Ver todas" lleva a las demás

#### Scenario: Sin curaduría publicada

- **WHEN** no hay ninguna colección curada vigente
- **THEN** la sección se muestra con normalidad solo con las generadas, sin un bloque vacío ni un mensaje aparte

#### Scenario: Sin colecciones destacadas

- **WHEN** ninguna lista tiene fila vigente en `user_list_featured`, o solo la tienen colecciones con sección propia
- **THEN** la sección no aparece en `/explore`

#### Scenario: Etiqueta de familia

- **WHEN** se muestra una colección generada por `anniversaries`
- **THEN** su tarjeta lleva la etiqueta "Efemérides"

#### Scenario: Familia de una colección manual

- **WHEN** se muestra una colección curada a la que se asignó la familia `discovery`
- **THEN** su tarjeta lleva la etiqueta "Descubrimiento", igual que una generada de esa familia

#### Scenario: Controles de desplazamiento

- **WHEN** se abre `/explore` a 390 px con 6 colecciones vigentes
- **THEN** las tarjetas forman una fila que se desliza con el gesto táctil, con la siguiente tarjeta asomando, y no hay
  controles anterior y siguiente

#### Scenario: Todo cabe en pantalla

- **WHEN** se abre `/explore` en un ancho de escritorio
- **THEN** todas las colecciones de la sección se ven sin desplazar y no hay controles de desplazamiento

#### Scenario: Seis de un vistazo

- **WHEN** hay 10 colecciones vigentes que la portada puede mostrar y se abre `/explore` en un ancho de escritorio
- **THEN** se ven 6 tarjetas en mosaico: la primera destacada con su descripción y hasta ocho carátulas, cuatro medianas y la
  sexta a lo ancho; las otras 4 quedan en la página de colecciones

#### Scenario: Cinco colecciones

- **WHEN** hay exactamente 5 colecciones vigentes y se abre `/explore` en un ancho de escritorio
- **THEN** el mosaico muestra la destacada y cuatro medianas, sin hueco ni tarjeta a lo ancho

#### Scenario: Pocas colecciones

- **WHEN** hay 3 colecciones vigentes
- **THEN** en escritorio se muestran como una fila de tres tarjetas medianas, sin destacada

#### Scenario: Colección con sección propia

- **WHEN** están vigentes "Novedades esenciales", "Ganadores del Grammy 2025" y "Cumplen años en diciembre"
- **THEN** la sección Colecciones de `/explore` muestra solo "Cumplen años en diciembre", y las tres aparecen en `/explore/collections`

#### Scenario: Las excluidas no ocupan lugar

- **WHEN** las cinco colecciones con sección propia tienen más peso que otras seis
- **THEN** la sección muestra las otras seis

#### Scenario: Curada de la familia Premios

- **WHEN** hay una colección curada vigente de la familia `awards`
- **THEN** aparece en la sección con la etiqueta "Premios"

#### Scenario: Etiqueta de los rankings

- **WHEN** se muestra en la página de colecciones "Lo más popular de diciembre de 2026"
- **THEN** su etiqueta dice "Rankings", no "Más valorados"

### Requirement: Sección de la comunidad en Explorar

La vista `/explore` SHALL mostrar la sección **Lo que mueve a la comunidad** (ancla `comunidad`) en cuatro pestañas: **Álbumes**, **Artistas** y
**Canciones**, con la popularidad reciente (capacidad `popularity`), y **Mejor valorados**. Álbumes y Mejor valorados SHALL mostrarse como un **top numerado**
de hasta `RAIL_SIZE` discos, **uno por artista**: cada disco con su posición en cifras grandes de contorno junto a la carátula (la n.º 1 en ámbar), todas las
carátulas del mismo tamaño, y debajo el título, el artista y la cifra (personas o nota); desde `md` en una rejilla de cuatro columnas (seis desde `lg`) que
se ve entera sin desplazar y, por debajo, en una fila con desplazamiento táctil. La posición SHALL ser la del orden de la lista (`ol`); la
cifra grande es decorativa. Artistas y Canciones SHALL mostrarse como un ranking de hasta 10: el n.º 1 como pieza grande y el resto numerado
en lista, el artista con su foto si la hay (sin foto, la carátula del disco que lo representa, `add-artist-portrait-fallback`, como cuadrado) y la canción con la
carátula de su disco y su artista. Cada ítem SHALL enlazar a su página.

Cada pestaña SHALL decir su regla bajo la fila de pestañas: en las tres de popularidad, la ventana usada ("en los últimos 30 días", "en los últimos 3 meses" o "desde el
principio"); en Mejor valorados, que ordena por promedio y desde cuántas valoraciones; en las dos de discos, que hay un disco por artista. Una pestaña sin
resultado SHALL NOT mostrarse y, sin ninguna, la sección SHALL omitirse. La primera pestaña con resultado SHALL estar activa al cargar, salvo que el ancla de la
dirección pida otra: `#mejor-valorados` SHALL abrir Mejor valorados y `#popular`, la primera. Cambiar de pestaña SHALL NOT pedir datos al servidor y, sin
JavaScript, SHALL verse la primera pestaña con resultado. Las pestañas SHALL ser accesibles por teclado (`tablist`, flechas). La cifra "N personas" SHALL aparecer solo desde 5.

#### Scenario: Tres pestañas

- **WHEN** hay álbumes, artistas y canciones con actividad suficiente, y menos de 6 artistas con discos bien valorados
- **THEN** la sección muestra tres pestañas, con Álbumes activa, y no muestra Mejor valorados

#### Scenario: Sin canciones populares

- **WHEN** no hay gestos sobre canciones
- **THEN** la pestaña Canciones no aparece y las demás con resultado sí

#### Scenario: Ventana honesta

- **WHEN** los álbumes populares se calcularon con todos los gestos por falta de actividad reciente
- **THEN** el subtítulo dice "desde el principio", no "en los últimos 30 días"

#### Scenario: Cambio de pestaña

- **WHEN** una persona elige la pestaña Artistas
- **THEN** ve la lista numerada de artistas sin recargar la página

#### Scenario: Top de álbumes

- **WHEN** hay 12 álbumes populares y se abre `/explore` a 1440 px
- **THEN** la pestaña Álbumes muestra los 12 en dos filas de seis, cada uno con su posición en cifras grandes y la carátula del mismo
  tamaño que las demás, sin desplazamiento

#### Scenario: Top de álbumes en el teléfono

- **WHEN** se abre `/explore` a 390 px
- **THEN** el top de álbumes es una fila que se desliza con el gesto táctil, con el siguiente disco asomando y sin desbordar la página

#### Scenario: Cuatro pestañas

- **WHEN** los cuatro rankings tienen resultado
- **THEN** la sección muestra Álbumes, Artistas, Canciones y Mejor valorados, en ese orden, con Álbumes activa

#### Scenario: Enlace antiguo a Mejor valorados

- **WHEN** una persona abre un enlace guardado a `/explore#mejor-valorados` y ese ranking tiene resultado
- **THEN** la página se sitúa en la sección de la comunidad con la pestaña Mejor valorados abierta

#### Scenario: Enlace antiguo a un ranking oculto

- **WHEN** una persona abre `/explore#mejor-valorados` y ese ranking no tiene resultado
- **THEN** la página se sitúa en la sección con su primera pestaña activa, sin error

### Requirement: Rieles por reglas con degradación grácil

La sección de la comunidad de `/explore` SHALL incluir los **mejor valorados** (álbumes por valoración agregada de `rating`), en una pestaña, y lo **popular ahora**
(capacidad `popularity`), en otras tres. Los mejor valorados de `/explore` SHALL incluir **un disco por artista**: el mejor colocado de su primer artista
principal. Los discos de "Various Artists" y los que no tienen artista principal SHALL NOT agruparse. Los de Inicio y del onboarding NO SHALL tener ese límite. El sistema SHALL distinguir dos umbrales, con nombres y significados diferentes:

- **Elegibilidad del álbum** (`MIN_RATINGS_PER_ALBUM` para el riel de valorados; para Popular ahora,
  las personas distintas de la capacidad `popularity`): un álbum solo entra si alcanza ese mínimo. Esto evita
  que un promedio alto con muy pocas señales quede por encima de uno respaldado por muchas.
- **Visibilidad del riel** (`MIN_ALBUMS_FOR_SECTION`): los mejor valorados se muestran solo si el número
  de álbumes elegibles, contado después de dejar un disco por artista, alcanza ese mínimo; Popular ahora sigue su propia ventana y sus mínimos por tipo.

Cada riel por reglas SHALL calcularse **sin tabla materializada**, y SHALL **omitirse por completo** cuando no
alcanza su mínimo — no SHALL mostrarse vacío ni con un texto de "todavía no hay datos". Los umbrales SHALL vivir
en constantes del servicio, ajustables sin migración.

#### Scenario: Riel oculto por falta de datos

- **WHEN** menos de `MIN_ALBUMS_FOR_SECTION` artistas tienen un álbum con al menos
  `MIN_RATINGS_PER_ALBUM` valoraciones
- **THEN** la pestaña Mejor valorados no aparece en `/explore`

#### Scenario: Riel visible cuando hay datos

- **WHEN** al menos `MIN_ALBUMS_FOR_SECTION` artistas tienen un álbum que alcanza `MIN_RATINGS_PER_ALBUM`
  valoraciones
- **THEN** la pestaña Mejor valorados aparece, ordenada por la valoración agregada de esos
  álbumes elegibles, sin tabla materializada

#### Scenario: Un promedio alto con pocas señales no domina el riel

- **WHEN** un álbum tiene un promedio de 5,0 con una sola valoración y otro tiene 4,7 con
  muchas
- **THEN** el primero no aparece en "mejor valorados" (no alcanza `MIN_RATINGS_PER_ALBUM`)
  y el riel no lo pone por encima del segundo

#### Scenario: Más reseñados

- **WHEN** se abre `/explore`
- **THEN** no hay un riel de más reseñados: las reseñas son uno de los gestos que cuentan en lo popular

#### Scenario: Un artista no llena los mejor valorados

- **WHEN** los nueve álbumes con mejor promedio son del mismo artista y hay otros siete artistas con un álbum elegible
- **THEN** la pestaña muestra ocho discos, uno por artista, y del primero solo el de mejor promedio

### Requirement: Novedades

La vista `/explore` SHALL incluir, como primera parte de la sección **Lanzamientos**, la parte **Novedades** con los release-groups de categoría
`studio` o `single_ep` cuya `first_release_date` (fecha completa, con precisión diaria) caiga
entre hoy menos `NEW_RELEASE_WINDOW_DAYS` días (90) y hoy, inclusive, ordenados por
`first_release_date` descendente y, ante empate, por `id`, acotado a `RAIL_SIZE` álbumes. La parte
SHALL excluir los álbumes sin `first_release_date` (solo año o mes conocidos), los de fecha
posterior a hoy y los sin carátula. La parte SHALL omitirse por completo cuando haya menos de
`MIN_ALBUMS_FOR_SECTION` álbumes elegibles. La sección Lanzamientos SHALL tener la forma del **horario** de Inicio: cada
parte es una lista de filas con columnas fijas —la fecha de lanzamiento (día y mes), la carátula pequeña, el título con su
artista y, solo en los próximos, un estado—, con **4 filas** por parte y sin desplegable: "Ver todo", hacia su listado completo, SHALL ser la única forma de ver
el resto. Una novedad SHALL NOT llevar estado, porque ya está publicada por definición. El horario de Inicio NO SHALL cambiar. Desde `lg`
las dos partes SHALL ir en dos columnas, Novedades a la izquierda; por debajo, una sobre otra. Cada parte SHALL llevar el
ancla de su nombre (`novedades`, `proximos`) para que los enlaces existentes sigan llegando. El riel de Novedades de la
página de género NO SHALL verse afectado por este requisito.

#### Scenario: Riel de novedades

- **WHEN** hay al menos `MIN_ALBUMS_FOR_SECTION` álbumes de estudio o single/EP con carátula lanzados en los
  últimos 90 días
- **THEN** `/explore` muestra la parte Novedades con los más recientes primero por fecha de lanzamiento, con
  la fecha en cada fila y un enlace "Ver todo →" a `/explore?novedades=1`

#### Scenario: Fuera de la ventana

- **WHEN** un álbum se lanzó hace 120 días
- **THEN** no aparece en la parte Novedades

#### Scenario: Lanzamiento futuro

- **WHEN** un álbum tiene `first_release_date` posterior a hoy
- **THEN** no aparece en la parte Novedades

#### Scenario: Fecha parcial

- **WHEN** un álbum solo tiene `first_release_year` (sin `first_release_date`)
- **THEN** no aparece en la parte Novedades

#### Scenario: Sin carátula

- **WHEN** un álbum reciente no tiene `cover_thumb_url`
- **THEN** no aparece en la parte Novedades

#### Scenario: Pocas novedades

- **WHEN** hay menos de `MIN_ALBUMS_FOR_SECTION` álbumes elegibles en la ventana
- **THEN** `/explore` no renderiza la parte Novedades ni un mensaje de vacío

#### Scenario: Orden dentro del mismo año

- **WHEN** dos álbumes de 2026 se lanzaron el 3 de mayo y el 20 de septiembre
- **THEN** el de septiembre aparece antes, sin importar cuál entró primero al catálogo

#### Scenario: Novedad sin estado

- **WHEN** `/explore` muestra la parte Novedades
- **THEN** cada fila lleva fecha, carátula, título y artista, sin la palabra "Publicado"

### Requirement: Próximos lanzamientos

La vista `/explore` SHALL incluir, como segunda parte de la sección **Lanzamientos** (junto a Novedades), la parte
**Próximos lanzamientos** con los release-groups de categoría `studio` o `single_ep` cuya `first_release_date` (fecha
completa) sea posterior a hoy y no pase de hoy más `UPCOMING_WINDOW_DAYS` días (180), ordenados por
`first_release_date` ascendente y, ante empate, por `id`, acotado a `RAIL_SIZE` álbumes. La parte SHALL excluir
los álbumes sin `first_release_date`, los de fecha igual o anterior a hoy y los sin carátula, SHALL NOT ordenar
por popularidad ni limitar por artista o familia de géneros, y SHALL omitirse por completo cuando haya menos de
`MIN_ALBUMS_FOR_SECTION` álbumes elegibles. Cada fila SHALL mostrar la fecha de lanzamiento (día y mes) y, como
estado, la **cuenta regresiva** ("Hoy", "Mañana", "En 5 días"), resaltada. La parte SHALL ser igual para todas las personas
y SHALL ofrecer "Ver todo →" hacia el listado completo. Sin novedades, Próximos lanzamientos SHALL ocupar sola la sección;
sin ninguna de las dos partes, la sección Lanzamientos SHALL omitirse.

#### Scenario: Riel de próximos lanzamientos

- **WHEN** hay al menos `MIN_ALBUMS_FOR_SECTION` álbumes de estudio o single/EP con carátula que salen en los
  próximos 180 días
- **THEN** `/explore` muestra, junto a Novedades, la parte Próximos lanzamientos con los más cercanos primero, la fecha y la cuenta regresiva en cada fila

#### Scenario: Lo de hoy no es un próximo lanzamiento

- **WHEN** un álbum tiene `first_release_date` igual a hoy
- **THEN** aparece en Novedades y no en Próximos lanzamientos

#### Scenario: Fuera de la ventana

- **WHEN** un álbum sale dentro de 200 días
- **THEN** no aparece en la parte Próximos lanzamientos

#### Scenario: Fecha parcial o sin carátula

- **WHEN** un álbum futuro solo tiene `first_release_year`, o no tiene `cover_thumb_url`
- **THEN** no aparece en la parte Próximos lanzamientos

#### Scenario: Pocos próximos lanzamientos

- **WHEN** hay menos de `MIN_ALBUMS_FOR_SECTION` álbumes elegibles
- **THEN** `/explore` no renderiza esa parte ni un mensaje de vacío

#### Scenario: Sin recorte por artista

- **WHEN** un artista tiene dos lanzamientos futuros dentro de la ventana
- **THEN** ambos pueden aparecer en la parte

#### Scenario: Horario de dos columnas

- **WHEN** hay 12 novedades y 9 próximos lanzamientos y se abre `/explore` a 1440 px
- **THEN** la sección Lanzamientos muestra Novedades a la izquierda y Próximos a la derecha, cuatro filas en cada una, sin "Ver N más", y "Ver todo"
  lleva al listado completo de cada parte

#### Scenario: Cuenta regresiva

- **WHEN** un próximo lanzamiento sale mañana
- **THEN** su fila muestra la fecha y el estado "Mañana"

#### Scenario: Solo próximos

- **WHEN** no hay novedades suficientes y sí próximos lanzamientos
- **THEN** la sección Lanzamientos muestra solo la parte Próximos lanzamientos, a todo el ancho

### Requirement: Sección Salón de la Fama de Explorar

Los salones SHALL ser la segunda parte de la última sección de `/explore`, junto a Premios, con el ancla `salon-de-la-fama`. La parte SHALL mostrar, bajo su encabezado,
**una tarjeta compacta por salón de la fama** con al menos una clase cerrada: tarjetas horizontales, una sobre otra cuando la parte
comparte la sección con Premios y lado a lado desde `md` cuando la ocupa sola, cada una con una tira de cuatro carátulas de las incorporaciones de su última clase (primero las que
tienen disco en el catálogo; las canciones, con la carátula de su disco ancla) y, al lado, el nombre del salón y el año de esa clase,
con el fondo teñido por la primera carátula. Cada tarjeta SHALL abrir la clase más reciente del salón en `/hall-of-fame`. La parte SHALL ofrecer un enlace "Ver todos" al índice `/hall-of-fame`, SHALL decir en una frase
en qué se distingue un salón de un premio y SHALL omitirse por completo sin clases cerradas. El encabezado SHALL decir "Salón de la Fama" con un solo salón y "Salones de la
Fama" con más de uno. SHALL NOT mostrar descripciones del sitio de la organización ni su logo, ni listar
las incorporaciones de la clase (eso es de la página de la clase).

#### Scenario: Última clase

- **WHEN** el Grammy Hall of Fame tiene cargadas sus cinco clases (2020, 2021, 2024, 2025 y 2026)
- **THEN** su tarjeta muestra "2026" y cuatro carátulas de las incorporaciones de esa clase, y abre `/es/hall-of-fame/grammy-hall-of-fame/2026`

#### Scenario: Incorporación sin ficha

- **WHEN** una incorporación de la clase no se pudo enlazar al catálogo y hay otras con disco
- **THEN** la tarjeta usa las carátulas de las que sí tienen disco, y la incorporación sin ficha se ve como texto, sin enlace, en la página de la clase

#### Scenario: Una tarjeta por salón

- **WHEN** el Grammy Hall of Fame (clase 2026) y el National Recording Registry (clase 2026) tienen clases cerradas y hay premios cargados
- **THEN** la parte, a la derecha de Premios desde `lg`, muestra el encabezado "Salones de la Fama" y dos tarjetas compactas una sobre otra, cada una con su
  nombre, "2026" y una tira de cuatro carátulas

#### Scenario: Un solo salón

- **WHEN** solo el Grammy Hall of Fame tiene clases cerradas
- **THEN** el encabezado de la parte dice "Salón de la Fama" y muestra una tarjeta

#### Scenario: Abrir la clase

- **WHEN** una persona abre la tarjeta del Registry
- **THEN** llega a `/es/hall-of-fame/national-recording-registry/2026`, con todas las incorporaciones de la clase

#### Scenario: Canción de la clase

- **WHEN** una de las carátulas es de una canción cuyo disco ancla está en el catálogo
- **THEN** la tarjeta muestra la carátula de ese disco

#### Scenario: Ver todos

- **WHEN** una persona abre "Ver todos" de la parte de los salones
- **THEN** llega al índice `/es/hall-of-fame`, donde cada salón aparece con su última clase y todas sus clases

#### Scenario: Sin clases

- **WHEN** ningún salón de la fama tiene una clase cerrada cargada
- **THEN** `/explore` no renderiza esa parte ni un mensaje de vacío
