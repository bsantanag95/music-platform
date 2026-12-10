# my-ratings-view-modes Specification

## Purpose
Modos de visualización de la biblioteca "Mis valoraciones": Muro (pared de carátulas con la Ficha del
puntaje, por defecto) y Lista (filas con la Ficha, el nombre del nivel y la regla de la banda), con la
preferencia guardada en el dispositivo, agrupación por tipo o por artista, barra de filtros con nombres
visibles y entradas sin datos repetidos.
## Requirements
### Requirement: Modos de visualización de la biblioteca
`/me/ratings` SHALL ofrecer dos modos de visualización — Muro y Lista — con un conmutador de opciones
excluyentes (`radiogroup`) navegable con las flechas, con el nombre de cada modo visible desde `md` (debajo, solo
el icono, con el nombre para lectores de pantalla y como `title`). El modo por defecto SHALL ser Muro, para
distinguir esta sección de Favoritos y Want to Listen, que abren en Detallada. Una preferencia guardada por la
versión anterior SHALL traducirse al leerla, sin pedir nada a la persona: `graphic` a Muro, `detailed` e
`index` a Lista; la traducción SHALL guardarse en la misma clave. La preferencia SHALL ser global de la persona, guardarse solo en
`localStorage` (clave `music-platform:rating-view-mode`) y aplicarse a todas las secciones de la
página. Hasta conocer la preferencia guardada, el listado SHALL mostrarse como un marcador de carga
neutro, no en el modo por defecto, de modo que la página NO SHALL pintar un modo y saltar después a
otro; la cabecera y la barra de herramientas NO SHALL esperar. Un valor guardado inválido SHALL
ignorarse, y un fallo al leer o escribir el almacenamiento NO SHALL romper la página. El conmutador
SHALL mostrarse si hay valoraciones o si hay búsqueda o filtros de tipo, estrellas, año o década
activos (aunque no haya resultados).

#### Scenario: Modo por defecto
- **WHEN** una persona sin preferencia guardada abre `/me/ratings`
- **THEN** ve la pared de carátulas del modo Muro

#### Scenario: La preferencia se recuerda
- **WHEN** la persona elige Lista y vuelve a abrir `/me/ratings`
- **THEN** la página se muestra en modo Lista, no en el defecto, sin mostrar antes la pared de carátulas

#### Scenario: Marcador mientras se lee la preferencia
- **WHEN** la página se renderiza y aún no se leyó la preferencia guardada
- **THEN** el listado es un marcador neutro (sin carátulas ni filas) y se reemplaza por el modo guardado sin pasar por otro modo

#### Scenario: Almacenamiento no disponible
- **WHEN** `localStorage` lanza al leer o escribir
- **THEN** la página funciona en modo Muro y el cambio de modo vale para la sesión

#### Scenario: Navegar el conmutador con el teclado
- **WHEN** el foco está en el modo Muro y se pulsa la flecha derecha
- **THEN** se selecciona el modo Lista y recibe el foco

#### Scenario: Conmutador con filtros sin resultados
- **WHEN** la persona filtra y no queda ninguna valoración
- **THEN** el conmutador de modo sigue visible

#### Scenario: Conmutador sin valoraciones
- **WHEN** una persona sin valoraciones abre la página sin filtros
- **THEN** el conmutador no se muestra

#### Scenario: Preferencia de la versión anterior
- **WHEN** la persona tenía guardado el modo Índice (`index`) o Detallada (`detailed`) y abre `/me/ratings`
- **THEN** la página se muestra en modo Lista, sin pasar por el muro, y la clave guarda `list`

#### Scenario: Gráfico guardado
- **WHEN** la persona tenía guardado `graphic`
- **THEN** la página se muestra en modo Muro y la clave guarda `wall`

### Requirement: Agrupación de la biblioteca
La biblioteca SHALL poder agruparse con un selector "Agrupar" con tres opciones: "Por tipo" (por
defecto), "Por artista" y "Sin agrupar". Con "Por tipo" SHALL mostrar dos secciones, Álbumes y
Canciones, en ese orden, cada una con su título y el contador de valoraciones de ese tipo
(`counts`); una sección sin valoraciones SHALL omitirse. Con "Por artista" SHALL mostrar una
sección por artista principal acreditado, ordenadas por nombre sin distinguir mayúsculas, con el nombre del artista enlazado a su página como encabezado y las valoraciones sin
artista en una sección "Sin artista" al final; dentro de cada sección SHALL separar "Álbumes" y
"Canciones" con un subencabezado (los álbumes primero), omitiendo el que no tenga entradas, y el
orden elegido SHALL regir dentro de cada subsección. Una línea sobre las secciones SHALL explicar ese
orden (artistas de la A a la Z; el orden elegido rige dentro de cada uno). El encabezado de artista SHALL
llevar el contador de sus valoraciones solo cuando ya estén cargadas todas las valoraciones (sin página
siguiente), porque entonces es exacto; mientras haya más páginas NO SHALL llevar contador, ya que la
sección puede quedar cortada entre páginas y el servidor no devuelve totales por artista. Con "Sin
agrupar" SHALL mostrar una lista única sin encabezados. La agrupación SHALL
aplicarse igual en los dos modos y respetar los filtros. Los artistas NO SHALL ser una opción del
filtro de tipo, porque no se valoran: "Por artista" solo reúne las valoraciones de álbumes y
canciones bajo su artista. La paginación SHALL ser continua entre secciones: cargar más SHALL
agregar entradas al final de la sección y subsección que corresponda.

#### Scenario: Secciones por tipo
- **WHEN** una persona con 12 álbumes y 3 canciones valorados abre `/me/ratings`
- **THEN** ve la sección "Álbumes" con 12 y la sección "Canciones" con 3

#### Scenario: Sección vacía
- **WHEN** filtra por tipo canción
- **THEN** ve solo la sección "Canciones", sin la sección "Álbumes"

#### Scenario: Sin agrupar
- **WHEN** elige "Sin agrupar"
- **THEN** ve una lista única, sin encabezados de sección, con álbumes y canciones mezclados según
  el orden elegido

#### Scenario: Los artistas no se valoran
- **WHEN** mira el filtro de tipo
- **THEN** solo ofrece Todo, Álbumes y Canciones, y ningún contador cuenta artistas

#### Scenario: Agrupar por artista
- **WHEN** elige "Por artista" y tiene 2 álbumes y 1 canción de Heart, y 1 álbum de Aimee Mann
- **THEN** ve la sección "Aimee Mann" con "Álbumes" (1) y la sección "Heart" con "Álbumes" (2) y
  "Canciones" (1), en ese orden, y los encabezados de artista enlazan a su página

#### Scenario: Contador de artista con todo cargado
- **WHEN** agrupa por artista y no hay más páginas, y Heart tiene 3 valoraciones
- **THEN** el encabezado "Heart" muestra el contador 3

#### Scenario: Sin contador de artista con más páginas
- **WHEN** agrupa por artista y hay más páginas por cargar
- **THEN** los encabezados de artista no llevan contador, y aparece al cargar la última página

#### Scenario: Orden explicado
- **WHEN** agrupa por artista
- **THEN** una línea sobre las secciones dice que van de la A a la Z y que el orden elegido rige dentro de cada artista

#### Scenario: Diferenciar canción de álbum bajo un artista
- **WHEN** una sección de artista tiene álbumes y canciones
- **THEN** los álbumes aparecen bajo el subencabezado "Álbumes" y las canciones, después, bajo
  "Canciones"

#### Scenario: Subsección vacía
- **WHEN** un artista solo tiene canciones valoradas
- **THEN** su sección muestra solo el subencabezado "Canciones"

#### Scenario: Valoración sin artista
- **WHEN** una canción valorada no tiene artista principal acreditado y se agrupa por artista
- **THEN** aparece en una sección "Sin artista" al final, sin enlace

#### Scenario: Cargar más
- **WHEN** hay más páginas y pulsa "Cargar más"
- **THEN** las entradas nuevas se suman a la sección de su tipo (o de su artista) y los contadores
  de tipo no cambian

### Requirement: Sin datos repetidos bajo un encabezado
Las entradas SHALL omitir los datos que el encabezado de su sección ya dice: con "Por artista" NO
SHALL repetir el artista ni el tipo (el encabezado nombra al artista y el subencabezado el tipo);
con "Por tipo" NO SHALL repetir el tipo; con "Sin agrupar" SHALL mostrar ambos. El año SHALL
mostrarse siempre que exista. La omisión SHALL aplicarse en los dos modos (en la línea de detalle de la fila de la Lista y en la
leyenda de la ficha de la pared, sin el artista ni el tipo, pero con el año) y NO SHALL afectar la etiqueta accesible de la
carátula, que conserva título, artista, tipo, estrellas y puntaje.

#### Scenario: Por artista sin repetir artista ni tipo
- **WHEN** la persona agrupa por artista y mira el modo Lista
- **THEN** las filas muestran el título y la nota, sin el nombre del artista ni "Álbum"/"Canción",
  y conservan el año

#### Scenario: Por tipo sin repetir el tipo
- **WHEN** la persona agrupa por tipo
- **THEN** las filas muestran el artista pero no "Álbum"/"Canción"

#### Scenario: Sin agrupar muestra todo
- **WHEN** la persona elige "Sin agrupar"
- **THEN** cada entrada muestra su artista y su tipo

#### Scenario: La etiqueta accesible no pierde datos
- **WHEN** la pared está agrupada por artista
- **THEN** la etiqueta de cada carátula sigue incluyendo artista y tipo

### Requirement: Contenedor de ancho único
`/me/ratings` SHALL usar el mismo ancho máximo en los dos modos de visualización (`max-w-6xl`, 1152 px), de modo
que cambiar de modo no mueva la cabecera, la barra de herramientas ni el conmutador. El título de la página SHALL
alinearse a la izquierda con el resto del contenido.

#### Scenario: Cambiar de modo no cambia el ancho
- **WHEN** la persona pasa de Lista a Muro en una pantalla ancha
- **THEN** el contenedor conserva el mismo ancho y la cabecera y la barra no se mueven

#### Scenario: Título alineado
- **WHEN** la persona abre `/me/ratings`
- **THEN** el título "Valoraciones" empieza en el mismo borde izquierdo que el resumen y la barra de filtros

### Requirement: Contadores honestos con filtros
La cabecera SHALL distinguir la biblioteca de un resultado filtrado. Sin búsqueda ni filtros de tipo,
estrellas, año o década, SHALL mostrar el total de valoraciones y el desglose por tipo, y "Sin
valoraciones" solo si la biblioteca está vacía. Con alguno de esos filtros activos SHALL contar
resultados ("3 resultados", "1 resultado") y NO SHALL decir "Sin valoraciones"; con 0 resultados SHALL
decir "Ningún resultado" y omitir el desglose "sin álbumes · sin canciones". Cambiar solo el orden o la
agrupación NO SHALL cambiar la etiqueta a "resultados".

#### Scenario: Filtro sin resultados
- **WHEN** la persona tiene valoraciones y busca un texto que no coincide con ninguna
- **THEN** la cabecera dice "Ningún resultado" y no dice "Sin valoraciones" ni "sin álbumes · sin canciones"

#### Scenario: Filtro con resultados
- **WHEN** filtra por 5★ y hay 7 valoraciones que coinciden
- **THEN** la cabecera dice "7 resultados" con su desglose por tipo

#### Scenario: Solo orden o agrupación
- **WHEN** cambia el orden a "Peor nota" sin otros filtros
- **THEN** la cabecera sigue mostrando el total de valoraciones de la biblioteca

#### Scenario: Biblioteca vacía
- **WHEN** una persona sin valoraciones abre la página
- **THEN** la cabecera dice "Sin valoraciones" y el estado vacío invita a explorar el catálogo

### Requirement: Un solo control para limpiar filtros
Mientras haya filtros activos SHALL haber un único "Limpiar filtros" visible. Cuando no hay
resultados y el estado vacío ofrece su propio "Limpiar filtros", la barra de herramientas NO SHALL
mostrar otro.

#### Scenario: Sin resultados
- **WHEN** los filtros no dejan ninguna valoración
- **THEN** hay exactamente un botón "Limpiar filtros", el del estado vacío

#### Scenario: Con resultados
- **WHEN** hay filtros activos y resultados
- **THEN** la barra muestra "Limpiar filtros" y no hay estado vacío

### Requirement: Filtro de tipo en segmentos con contador
El filtro de tipo SHALL ser un control segmentado de botones con `aria-pressed` — "Todo", "Álbumes" y
"Canciones" — junto al buscador, cada uno con su cantidad (`facets.types`; "Todo" es la suma de las dos). El
segmento activo SHALL marcarse y pulsarlo de nuevo no SHALL quitarlo: para volver a todos se elige "Todo". Los
artistas NO SHALL ofrecerse como tipo, porque no se valoran.

#### Scenario: Cambiar de tipo
- **WHEN** la persona pulsa "Canciones"
- **THEN** el segmento queda activo, la lista muestra solo canciones y los contadores de "Todo" y "Álbumes" no cambian

#### Scenario: Contadores con búsqueda
- **WHEN** busca "heart" y 4 de sus resultados son álbumes y 2 son canciones
- **THEN** los segmentos muestran "Todo 6", "Álbumes 4" y "Canciones 2"

#### Scenario: Volver a todos
- **WHEN** con "Canciones" activo pulsa "Todo"
- **THEN** se quita el filtro de tipo y la URL deja de llevar `type`

### Requirement: Tu escala con media, regla y niveles
Bajo el título, `/me/ratings` SHALL mostrar «Tu escala», calculada del conjunto visible (`facets.scale`, con todos
los filtros vigentes):
- la fila de contadores con el total o los resultados y el desglose por tipo, según los contadores honestos;
- el puntaje medio redondeado a entero, en un cuadro con el color de su nivel y `/100`, con la mediana y el rango
  (mínimo–máximo) en texto; sin ningún puntaje en el conjunto, un texto «Aún sin puntajes» sin cuadro de color;
- una regla de 1 a 100 con los siete tramos de nivel en su color, una marca por cada valor de puntaje usado con
  altura según su cantidad y una línea en la media; la regla SHALL ser decorativa para lectores de pantalla porque
  la leyenda y el texto llevan los mismos datos;
- la leyenda de los siete niveles, de Muy bajo a Muy alto, cada uno con su color, nombre, rango y cantidad de
  valoraciones (las sin puntaje cuentan en el nivel de su banda de estrellas); un nivel sin valoraciones SHALL
  verse atenuado;
- cuando hay valoraciones sin puntaje, un botón con su cantidad («21 sin afinar») que abre la bandeja «Por afinar»
  y le pasa el foco.
La media y la mediana SHALL derivarse de `facets.scale.scores`, así que nunca discrepan con la regla. Son de la
propia persona, no un promedio de la comunidad. Con filtros que reducen el conjunto, «Tu escala» SHALL indicar que
describe esos resultados. SHALL ocultarse con la biblioteca vacía y sin filtros, y con 0 resultados SHALL mostrar
solo la fila de contadores. Tras afinar, cambiar estrellas o puntaje, o borrar una valoración, «Tu escala», los
segmentos de tipo y las cantidades del selector de estrellas SHALL actualizarse en el lugar, sin recargar ni
reordenar la lista. La página NO SHALL mostrar el histograma ni el promedio de estrellas.

#### Scenario: Ver la escala
- **WHEN** una persona tiene puntajes 99, 86, 86 y 72 y dos valoraciones sin puntaje de 3★ y abre `/me/ratings`
- **THEN** ve la media 86 en el color de Alto, «mediana 86 · rango 72–99», marcas en 72, 86 (más alta) y 99, la
  leyenda con Muy alto 1, Alto 2, Medio alto 1, Medio bajo 2 y el resto en 0, y «2 sin afinar»

#### Scenario: Sin puntajes
- **WHEN** todas sus valoraciones tienen solo estrellas
- **THEN** «Tu escala» dice «Aún sin puntajes», la leyenda cuenta cada valoración en el nivel de su banda y el
  contador ofrece afinarlas

#### Scenario: Ajuste tras afinar
- **WHEN** afina en 77 una valoración de 4★ que no tenía puntaje
- **THEN** aparece la marca de 77, la media y la mediana se recalculan, el contador sin afinar baja en uno y la
  leyenda de Medio alto no cambia, sin que la lista cambie de orden

#### Scenario: Ajuste tras borrar
- **WHEN** borra una valoración con puntaje 95 de tipo canción
- **THEN** la marca de 95 baja o desaparece, Muy alto baja en uno y el segmento «Canciones» baja en uno

#### Scenario: Con filtros
- **WHEN** filtra por tipo «Canciones»
- **THEN** «Tu escala» se calcula solo con las canciones e indica que describe esos resultados

#### Scenario: Sin valoraciones
- **WHEN** una persona sin valoraciones abre la página sin filtros
- **THEN** no hay «Tu escala» ni histograma

#### Scenario: Accesible sin la regla
- **WHEN** un lector de pantalla recorre «Tu escala»
- **THEN** oye la media con su nivel, la mediana, el rango, cada nivel con su cantidad y el botón «2 sin afinar», y
  la regla no se anuncia

### Requirement: Barra única con el panel Filtros
La página SHALL mostrar una sola barra con el buscador, el filtro de tipo en segmentos, el selector de orden, un
botón «Filtros» y el conmutador de modo; en pantallas anchas SHALL caber en una fila. El botón «Filtros» SHALL
desplegar en el flujo de la página (no como diálogo) un panel con los selectores de Año, Década, Estrellas y
Agrupar, y SHALL exponer `aria-expanded` y `aria-controls`. El botón SHALL mostrar la cantidad de filtros activos
del panel (Año o Década, Estrellas, y Agrupar distinto de «Por tipo») y destacarse cuando hay alguno o el panel
está abierto. Si la página carga con alguno de esos filtros activos, el panel SHALL empezar abierto. El selector de
Estrellas SHALL ofrecer «Todas» y los diez valores de 5 a ½ con su cantidad (`facets.stars`); un valor sin
valoraciones SHALL estar deshabilitado salvo que sea el activo. Cada selector SHALL mostrar su nombre (Año, Década,
Estrellas, Ordenar, Agrupar) de forma visible sobre el control, sin necesidad de abrirlo. Con algún filtro activo
SHALL haber un «Limpiar filtros» visible, y uno solo (regla de un solo control). El buscador SHALL aplicarse tras
una breve pausa al escribir. Los filtros, el orden, la búsqueda y la agrupación SHALL reflejarse en la URL para
poder recargar o compartir el enlace sin perder el estado; el modo de visualización y el estado del panel NO SHALL
reflejarse en la URL.

#### Scenario: Una fila
- **WHEN** la persona abre `/me/ratings` en una pantalla de 1440 px
- **THEN** buscador, segmentos, Ordenar, «Filtros» y el conmutador de modo están en la misma fila y no hay
  histograma

#### Scenario: Abrir los filtros
- **WHEN** pulsa «Filtros»
- **THEN** el botón queda con `aria-expanded="true"` y aparece el panel con Año, Década, Estrellas y Agrupar, cada
  uno con su nombre visible

#### Scenario: Filtrar por estrellas desde el panel
- **WHEN** elige «4,5★ · 3» en Estrellas
- **THEN** la lista muestra solo las de 4,5★, la URL conserva `stars=4.5` y el botón dice «Filtros · 1»

#### Scenario: Enlace con filtros
- **WHEN** abre `/me/ratings?stars=5&group=artist`
- **THEN** el panel empieza abierto con 5★ y «Por artista» elegidos y el botón dice «Filtros · 2»

#### Scenario: Estado en la URL
- **WHEN** la persona filtra por 5 estrellas y busca "abbey"
- **THEN** la URL conserva `stars=5` y `q=abbey`, y al recargar la página ve el mismo resultado

#### Scenario: Limpiar filtros
- **WHEN** hay filtros activos y pulsa «Limpiar filtros»
- **THEN** se restablecen el buscador, los filtros, el orden y la agrupación a sus valores por defecto

#### Scenario: El modo y el panel no viajan en la URL
- **WHEN** la persona cambia de modo o abre el panel
- **THEN** la URL no cambia

#### Scenario: Valor de estrellas sin valoraciones
- **WHEN** no tiene ninguna valoración de 1★
- **THEN** la opción «1★ · 0» está deshabilitada

### Requirement: Áreas táctiles de 44 px con puntero grueso
En dispositivos con puntero grueso (`pointer: coarse`), las estrellas editables de la fila de la Lista, el
conmutador de modo de visualización, la Ficha del puntaje (en la Lista y en el muro), los segmentos de tipo, el botón «Filtros», el contador «sin afinar» de «Tu escala»,
el encabezado de la bandeja «Por afinar» y sus cifras SHALL tener al menos 44 px de alto, y cada mitad de estrella
editable SHALL medir al menos 24 px de ancho. Con puntero fino su tamaño NO SHALL cambiar. Cuando las estrellas y el
puntaje no quepan en una línea, el puntaje SHALL bajar a la línea siguiente en vez de desbordar.

#### Scenario: Teléfono
- **WHEN** la persona usa un dispositivo con puntero grueso y ve la Lista
- **THEN** la Ficha y el conmutador miden al menos 44 px de alto, y donde las estrellas se editan en la fila cada
  estrella mide 48 × 44 px

#### Scenario: Barra y bandeja en el teléfono
- **WHEN** la persona usa un dispositivo con puntero grueso
- **THEN** cada segmento de tipo, el botón «Filtros», el encabezado de la bandeja y cada cifra de la bandeja miden
  al menos 44 px de alto

#### Scenario: Ratón
- **WHEN** la persona usa un ratón
- **THEN** los controles conservan su tamaño compacto

### Requirement: Modo Muro con la Ficha del puntaje
El modo Muro SHALL mostrar una pared de carátulas cuadradas en hasta seis columnas (cinco hasta `xl`, dos en teléfono) con su
leyenda debajo: el título, una línea de detalle con el artista, el tipo y el año (según la agrupación), la fila de
estrellas y, si hay puntaje, el nombre de su nivel. Sobre la esquina inferior izquierda de cada carátula SHALL ir
la Ficha: con puntaje, un cuadro con el número en grande y `/100`, con el fondo y el tono de su nivel
(`score-levels`); sin puntaje, el mismo cuadro con borde punteado del color del nivel de sus estrellas, la palabra
«afinar» y la banda de puntaje que permiten sus estrellas (`96–100` para 5★). La Ficha SHALL ser un botón separado del enlace
de la carátula: con puntaje abre el diálogo de puntaje y sin puntaje abre el selector de banda para afinar
(`my-ratings-library`). Con puntero grueso SHALL medir al menos 44 px de alto. La carátula SHALL enlazar a la página
del álbum o la canción. La etiqueta accesible del enlace de la carátula SHALL exponer título, artista, tipo,
estrellas, puntaje (`86/100`, o "Sin afinar") y el nombre del nivel si hay puntaje; la Ficha SHALL llamarse "Editar
la nota de …" con el puntaje y su nivel, o "Afinar … entre 96 y 100". Cada carátula SHALL llevar una marca fija de
tipo (disco para álbum, nota musical para canción) en la esquina superior derecha. Una canción sin carátula propia
SHALL mostrar la carátula del álbum donde aparece o, si no hay, el disco genérico. Las seis primeras carátulas
SHALL cargarse con prioridad. El contenedor SHALL tener el ancho único de la página.

#### Scenario: Ver el puntaje sin pasar el cursor
- **WHEN** la persona abre `/me/ratings` en modo Muro y tiene un álbum con 4★ y 88
- **THEN** la carátula lleva la Ficha `88` con el color del nivel Alto y la leyenda muestra el título, el detalle,
  las estrellas y "Alto"

#### Scenario: Sin puntaje
- **WHEN** una valoración de 5★ no tiene puntaje
- **THEN** su Ficha es un recuadro punteado del color de Muy alto con "afinar" y "96–100", y la leyenda no muestra
  ningún nombre de nivel

#### Scenario: Navegar a la ficha
- **WHEN** hace clic sobre la carátula fuera de la Ficha
- **THEN** navega a la página del álbum o la canción

#### Scenario: Editar desde la pared
- **WHEN** activa la Ficha de una carátula con puntaje
- **THEN** se abre el diálogo de puntaje con la valoración de esa carátula y no se navega

#### Scenario: Teclado
- **WHEN** la persona recorre la pared con Tab
- **THEN** cada carátula tiene dos paradas, el enlace y la Ficha, y ambas muestran el foco

#### Scenario: Táctil
- **WHEN** la persona usa un dispositivo con puntero grueso
- **THEN** la Ficha mide al menos 44 px de alto y la pared muestra dos columnas en un teléfono

#### Scenario: Distinguir canción de álbum
- **WHEN** la pared muestra un álbum y una canción sin agrupar
- **THEN** el álbum lleva la marca de disco y la canción la de nota musical, y la línea de detalle de cada
  una dice "Álbum" o "Canción"

#### Scenario: Canción sin carátula
- **WHEN** una canción valorada no tiene carátula
- **THEN** la pared muestra el disco genérico con su Ficha y la ficha funciona igual

#### Scenario: Etiqueta accesible completa
- **WHEN** un lector de pantalla recorre una carátula valorada con 4★ y 88
- **THEN** anuncia título, artista, tipo, "4 estrellas", "88/100" y "Alto"

#### Scenario: Primera fila con prioridad
- **WHEN** la pared se muestra con más de seis carátulas
- **THEN** las seis primeras se cargan con prioridad y el resto de forma diferida

### Requirement: Modo Lista con la Ficha y la regla de la banda
El modo Lista SHALL mostrar las valoraciones como una lista ordenada (`<ol>`) con una fila por valoración separada de
la siguiente por una línea fina. Cada fila SHALL tener: el número de su posición dentro de la sección, solo con el orden
«Mejor nota» y solo desde `sm` (decorativo: la lista ordenada ya anuncia la posición); la carátula (48 px; 44 px en
teléfono); el título enlazado a la página del álbum o la canción y, debajo, el artista, el tipo y el año según la
agrupación; las estrellas, editables en la fila desde `sm` con el control de selección de `rating-display`; y a la
derecha la Ficha del puntaje (`RatingLevelBadge`, la misma del muro y con el mismo comportamiento: con puntaje abre
el diálogo, sin puntaje es punteada con «afinar» y la banda y abre el selector para afinar en el lugar), con el
nombre del nivel y una mini regla con una marca por cifra de la banda de sus estrellas (de 5 a 20 marcas), que marca dónde cae el
puntaje (las anteriores en el color del nivel atenuado, la del puntaje en el color pleno y más alta, las siguientes
en gris; sin puntaje, todas en gris). La mini regla SHALL ser decorativa (`aria-hidden`). En pantallas angostas la
fila SHALL reducirse a carátula, título (con las estrellas de solo lectura en la línea de detalle) y Ficha, sin el
número, el nombre del nivel ni la mini regla. Las seis primeras carátulas SHALL cargarse con prioridad.

#### Scenario: Fila con puntaje
- **WHEN** la persona ve en modo Lista, ordenado por «Mejor nota», un álbum con 4★ y 88 en tercera posición
- **THEN** la fila muestra el 3, la carátula, el título con su detalle, cuatro estrellas, la Ficha 88 en el
  color de Alto, «Alto» y la mini regla de cinco marcas con la tercera resaltada

#### Scenario: Fila sin puntaje
- **WHEN** una valoración de 5★ no tiene puntaje
- **THEN** su Ficha es punteada del color de Muy alto con «afinar» y «96–100», no muestra nombre de nivel y la mini
  regla tiene sus cinco marcas en gris

#### Scenario: Afinar desde la Lista
- **WHEN** la persona activa esa Ficha punteada y elige 98
- **THEN** se guarda 5★ con 98 sin abrir el diálogo, la Ficha muestra 98 en el color de Muy alto, la fila no cambia
  de posición y el foco vuelve a la Ficha

#### Scenario: Número solo como ranking
- **WHEN** la persona ordena por «Más reciente», «Título» o «Peor nota»
- **THEN** las filas no muestran número de posición

#### Scenario: Teléfono
- **WHEN** la persona ve la Lista en una pantalla angosta
- **THEN** cada fila muestra carátula, título, detalle con las estrellas y la Ficha, sin desbordar el ancho

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre una fila con 4★ y 88
- **THEN** anuncia la posición en la lista, el título, las estrellas y la Ficha «Editar la nota de … 88, Alto», y no
  lee la mini regla

