# my-ratings-library Specification

## Purpose
Biblioteca de valoraciones propias del usuario, con filtros, orden y edición en fila.
## Requirements
### Requirement: Biblioteca de valoraciones propias
El sistema SHALL ofrecer a cada persona con sesión una página "Mis valoraciones"
(`/me/ratings`) con sus valoraciones de álbumes y canciones. Cada entrada SHALL mostrar la
carátula, el título enlazado a su página, el artista principal, el tipo (álbum o canción), el
año de salida cuando existe, la nota con el formato de `rating-display` (estrellas y `86/100`,
o estrellas y `4,5` sin puntaje) y los controles de edición, con el nivel de detalle que fija
el modo de visualización (`my-ratings-view-modes`). La página SHALL paginarse y SHALL mostrar
el total de valoraciones desglosado por tipo (álbumes y canciones); el desglose SHALL respetar
los filtros vigentes y la API SHALL devolverlo como `counts` junto con `total`. Las valoraciones
de artistas NO SHALL listarse ni contarse. Sin valoraciones, la página SHALL decirlo y enlazar a
Explorar; sin sesión SHALL redirigir al inicio de sesión.

#### Scenario: Ver mis valoraciones
- **WHEN** una persona con 12 álbumes y 3 canciones valorados abre `/me/ratings`
- **THEN** ve 15 valoraciones paginadas, cada una con su carátula, título, artista, tipo y
  nota, y el total "15"

#### Scenario: Desglose por tipo
- **WHEN** esa persona abre `/me/ratings`
- **THEN** la respuesta trae `counts` con 12 álbumes y 3 canciones, y la página lo muestra junto
  al total

#### Scenario: El desglose respeta los filtros
- **WHEN** filtra por 5 estrellas y solo 4 de sus álbumes y 1 de sus canciones tienen 5 estrellas
- **THEN** `counts` trae 4 álbumes y 1 canción

#### Scenario: Sin valoraciones
- **WHEN** una persona sin valoraciones abre `/me/ratings`
- **THEN** ve el mensaje de vacío con un enlace a Explorar

#### Scenario: Sin sesión
- **WHEN** una persona sin sesión abre `/me/ratings`
- **THEN** es redirigida al inicio de sesión

### Requirement: Solo el dueño ve su biblioteca
La biblioteca y su puntaje SHALL ser visibles únicamente para su dueño. El endpoint
`GET /api/me/ratings` SHALL requerir sesión, SHALL tomar el usuario de la sesión y NO SHALL
aceptar ningún parámetro que seleccione otro usuario; NO SHALL existir una ruta pública
equivalente. Los seguidores aprobados y los visitantes SHALL seguir viendo solo estrellas
donde ya las ven y el puntaje solo en las valoraciones destacadas.

#### Scenario: Solo mis filas
- **WHEN** dos personas valoraron los mismos álbumes con puntajes distintos y una de ellas
  pide `GET /api/me/ratings`
- **THEN** la respuesta contiene únicamente sus propias valoraciones

#### Scenario: Sin sesión
- **WHEN** se llama a `GET /api/me/ratings` sin sesión
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

### Requirement: Orden por nota con los sin puntaje después
La biblioteca SHALL ordenarse por: mejor nota (por defecto), peor nota, más reciente o
título. "Mejor nota" SHALL ordenar por estrellas descendente y, dentro de las mismas
estrellas, por puntaje detallado descendente; "peor nota" por estrellas y puntaje
ascendentes. En ambos sentidos, dentro de las mismas estrellas, las valoraciones sin puntaje
SHALL ir después de las que lo tienen, sin imputarles ningún valor; el desempate final SHALL
ser la fecha de actualización descendente. "Más reciente" SHALL ordenar por fecha de
actualización descendente y "título" por título ascendente sin distinguir acentos ni
mayúsculas. Con la agrupación por tipo (`group=type`) el orden elegido SHALL aplicarse dentro de
cada tipo, con los álbumes antes que las canciones; con la agrupación por artista (`group=artist`)
SHALL ordenar primero por el nombre del artista principal acreditado (sin distinguir mayúsculas,
con las valoraciones sin artista al final), luego los álbumes antes que las canciones y dentro de
cada tipo aplicar el orden elegido; con `group=none` SHALL aplicarse a toda la lista. Un valor de orden inválido SHALL responder `400` con código `VALIDATION_ERROR`.

#### Scenario: Mejor nota con desempate por puntaje
- **WHEN** una persona tiene tres discos de 4 estrellas con puntajes 78, 72 y sin puntaje, y
  uno de 4,5 estrellas
- **THEN** el orden "mejor nota" es el de 4,5, luego 78, 72 y el sin puntaje

#### Scenario: Peor nota con los sin puntaje después
- **WHEN** ordena por "peor nota" esos mismos discos de 4 estrellas
- **THEN** quedan 72, 78 y el sin puntaje, y el de 4,5 al final

#### Scenario: Orden dentro de cada tipo
- **WHEN** una persona con `group=type` ordena por "mejor nota" y tiene una canción de 5★ y un
  álbum de 3★
- **THEN** el álbum de 3★ aparece antes que la canción de 5★, porque los álbumes van primero y el
  orden rige dentro de cada tipo

#### Scenario: Orden por artista
- **WHEN** esa persona usa `group=artist` con "mejor nota" y tiene un álbum de 3★ de "Aimee Mann",
  una canción de 5★ y un álbum de 4★ de "Heart"
- **THEN** el orden es: el álbum de Aimee Mann, el álbum de 4★ de Heart y la canción de 5★ de
  Heart; y una valoración sin artista queda al final

#### Scenario: Orden sin agrupar
- **WHEN** esa persona usa `group=none` con "mejor nota"
- **THEN** la canción de 5★ aparece antes que el álbum de 3★

#### Scenario: Orden inválido
- **WHEN** se pide un orden que no existe
- **THEN** la API responde `400` con código `VALIDATION_ERROR`

### Requirement: Filtros de la biblioteca
La biblioteca SHALL poder filtrarse por estrellas (un valor de ½ a 5), tipo (álbum o
canción), año de salida, década y una búsqueda de texto `q`, combinables entre sí. La búsqueda
SHALL coincidir, sin distinguir mayúsculas, con el título del álbum o la canción o con el nombre
de su artista principal acreditado. El año de una canción SHALL ser el
menor año de salida de los álbumes donde aparece; una canción sin año de ningún álbum SHALL
quedar sin año y fuera de los filtros de año y década. El selector de año SHALL ofrecer solo
los años que tienen valoraciones. Si llegan año y década, el año SHALL mandar. Filtrar por
año con el orden "mejor nota" y `group=none` SHALL dar el ranking de ese año. Los filtros inválidos SHALL
responder `400` con código `VALIDATION_ERROR`. Con filtros sin resultados, la página SHALL
ofrecer limpiarlos.

#### Scenario: Top del año
- **WHEN** una persona filtra por el año 1987 con el orden "mejor nota" y sin agrupar
- **THEN** ve solo las valoraciones de discos y canciones de 1987, de la mejor a la peor nota

#### Scenario: Filtrar por estrellas y tipo
- **WHEN** filtra por 5 estrellas y tipo canción
- **THEN** ve solo sus canciones valoradas con 5 estrellas

#### Scenario: Buscar por título o artista
- **WHEN** escribe "floyd" en el buscador
- **THEN** ve solo las valoraciones cuyo título o artista principal contiene "floyd", y `counts`
  y el total reflejan esa búsqueda

#### Scenario: Canción sin año
- **WHEN** una canción valorada no está en ningún álbum con año de salida y la persona filtra por
  una década
- **THEN** esa canción no aparece, y sí aparece sin filtro de año

#### Scenario: Filtros sin resultados
- **WHEN** los filtros no tienen ninguna valoración
- **THEN** la página lo dice y ofrece "Limpiar filtros"

### Requirement: Edición en la fila
Cada entrada SHALL permitir abrir el diálogo de puntaje (`album-personal-panel`) con su
valoración, que permite afinar el puntaje, destacar o quitar de destacadas y borrar la nota. En
la fila del modo Lista, desde `sm`, SHALL además permitir cambiar las estrellas con el control de selección
de estrellas de `rating-display`; en el muro y en la Lista del teléfono las estrellas SHALL cambiarse
solo desde el diálogo. En los dos modos, una entrada sin puntaje SHALL permitir además afinar en
el lugar: su Ficha abre un selector con las diez cifras de la banda de sus estrellas (`91`…`100` para
5★); elegir una SHALL guardar ese puntaje con las mismas estrellas sin abrir el diálogo, y el selector
SHALL ofrecer "Más opciones" para abrir el diálogo completo. Si el guardado falla, el selector SHALL
seguir abierto con un aviso de error accesible y la entrada SHALL quedar como estaba. Escape o un clic
fuera SHALL cerrarlo y devolver el foco a la Ficha. Cambiar las estrellas SHALL conservar el puntaje solo si sigue siendo
coherente; si no, SHALL guardarse sin puntaje y avisar de forma accesible cuál se quitó. Tras
editar, la entrada SHALL actualizarse en el lugar sin reordenarse hasta que se cambie el orden o
los filtros, o se recargue la página. Borrar la nota SHALL quitar la entrada y actualizar el total
y el contador de su tipo.

#### Scenario: Cambiar estrellas conserva un puntaje coherente
- **WHEN** una persona con 4,5★ · 86 cambia las estrellas a 4,5 (sin cambio) o a 5★
- **THEN** con 4,5 nada cambia, y con 5★ se guarda sin puntaje y se avisa que se quitó el 86

#### Scenario: Afinar desde la fila
- **WHEN** la persona abre el diálogo desde la Ficha de una fila de la Lista de 4★ y guarda 76
- **THEN** la fila muestra 4 estrellas y la Ficha 76 en el color de Medio alto, sin cambiar de posición

#### Scenario: Afinar desde la pared
- **WHEN** la persona abre el diálogo desde la Ficha de una carátula con puntaje del modo Muro y guarda 76
- **THEN** la Ficha de esa carátula muestra 76 con el color de su nivel, sin cambiar de posición

#### Scenario: Afinar en el lugar
- **WHEN** la persona activa la Ficha punteada de una carátula de 5★ sin puntaje y elige 94
- **THEN** se guarda 5★ con puntaje 94 sin abrir el diálogo, la Ficha muestra 94 con el color de Muy alto, la
  entrada no cambia de posición y el foco vuelve a la Ficha

#### Scenario: Falla al afinar en el lugar
- **WHEN** la persona elige una cifra y el guardado falla
- **THEN** el selector sigue abierto con el aviso "No pudimos guardar el puntaje" y la Ficha sigue punteada

#### Scenario: Más opciones
- **WHEN** la persona elige "Más opciones" en el selector
- **THEN** el selector se cierra y se abre el diálogo de puntaje de esa valoración

#### Scenario: Borrar desde la fila
- **WHEN** la persona confirma "Borrar nota" desde el diálogo de una fila
- **THEN** la fila desaparece y el total baja en uno

### Requirement: Marca "Sin afinar"
Las entradas sin puntaje detallado SHALL mostrar, en los dos modos, la Ficha punteada del color del nivel de sus
estrellas, con "afinar" y la banda (`96–100` para 5★), que abre el selector para afinar en el lugar; ningún modo SHALL
mostrar un guion `—` en su lugar. La frase "Sin
afinar" NO SHALL repetirse como texto visible en cada entrada, y SHALL seguir en la etiqueta accesible del enlace de
la carátula del modo Gráfico. La marca SHALL existir solo en esta página.

#### Scenario: Fila sin puntaje
- **WHEN** una valoración de 4 estrellas no tiene puntaje detallado
- **THEN** su fila de la Lista muestra las estrellas y la Ficha punteada del color de Alto con "afinar" y
  "86–90", y al activarla se abre el selector con las cifras 86 a 90

#### Scenario: Carátula sin puntaje
- **WHEN** esa misma valoración se ve en el modo Muro
- **THEN** su carátula lleva la Ficha punteada del color de Alto con "afinar" y "86–90", y al activarla se
  abre el selector con las cifras 86 a 90

#### Scenario: Banda ancha
- **WHEN** una valoración de ½ estrella no tiene puntaje detallado
- **THEN** su Ficha muestra "1–20" y el selector ofrece las veinte cifras de 1 a 20

### Requirement: Accesos a la biblioteca
El menú de usuario (escritorio y panel móvil) SHALL ofrecer el acceso "Valoraciones"
("Ratings" en inglés), sin posesivo, y el perfil propio SHALL ofrecer un enlace a la
biblioteca visible solo para su dueño, con la misma etiqueta. El título de la página
`/me/ratings` SHALL ser "Valoraciones".

#### Scenario: Desde el perfil propio
- **WHEN** una persona abre su propio perfil
- **THEN** ve un enlace "Valoraciones" que lleva a `/me/ratings`, y quien visita el perfil
  de otra persona no lo ve

#### Scenario: Desde el menú de usuario
- **WHEN** una persona abre el menú de usuario
- **THEN** encuentra "Valoraciones" y no "Mis valoraciones"

### Requirement: Fallo al cambiar las estrellas desde la fila
Si guardar las estrellas desde la fila del modo Lista falla, la fila SHALL mostrar un aviso
accesible (`role="alert"`) con el mensaje de error de guardado, SHALL conservar las estrellas
anteriores y SHALL permitir reintentar; el aviso SHALL desaparecer al reintentar. El error NO SHALL
ignorarse en silencio.

#### Scenario: Falla el guardado
- **WHEN** la persona cambia las estrellas de una fila de 4★ a 5★ y el guardado falla
- **THEN** la fila sigue mostrando 4★ y aparece el aviso "No pudimos guardar el cambio. Intenta de nuevo."

#### Scenario: Reintentar quita el aviso
- **WHEN** tras el fallo la persona vuelve a elegir estrellas
- **THEN** el aviso desaparece mientras se guarda, y reaparece solo si vuelve a fallar

### Requirement: Facetas de estrellas y tipo
La respuesta de `GET /api/me/ratings` SHALL incluir, junto a `facets.years`, las facetas `facets.stars` y
`facets.types`. `facets.stars` SHALL ser una lista de diez entradas `{ value, count }`, una por cada valor de ½
a 5 en pasos de ½ (de menor a mayor, con `count` 0 si no hay valoraciones de ese valor), calculada con la
búsqueda, el año o la década y el tipo vigentes pero **sin** el filtro de estrellas. `facets.types` SHALL ser
`{ "release-group": number, recording: number }`, calculada con la búsqueda, el año o la década y las
estrellas vigentes pero **sin** el filtro de tipo. Así cada faceta sigue mostrando las alternativas de su
propio filtro. `total`, `counts` e `items` NO SHALL cambiar. Las facetas SHALL calcularse con una sola
consulta agrupada adicional, no con una por faceta.

#### Scenario: Faceta de estrellas ignora el filtro de estrellas
- **WHEN** la persona filtra por 5 estrellas y tiene 3 valoraciones de 5★ y 2 de 4,5★
- **THEN** `items` y `total` traen solo las de 5★ y `facets.stars` sigue reportando 3 en 5★ y 2 en 4,5★

#### Scenario: Faceta de estrellas respeta tipo y búsqueda
- **WHEN** filtra por tipo canción y busca "floyd"
- **THEN** `facets.stars` cuenta solo canciones que coinciden con "floyd", repartidas por estrellas

#### Scenario: Faceta de tipo ignora el filtro de tipo
- **WHEN** filtra por tipo canción y tiene 12 álbumes y 3 canciones
- **THEN** `counts` trae 0 álbumes y 3 canciones, y `facets.types` sigue trayendo 12 álbumes y 3 canciones

#### Scenario: Faceta de tipo respeta las estrellas
- **WHEN** filtra por 5 estrellas y de sus 15 valoraciones 4 son de 5★ (3 álbumes y 1 canción)
- **THEN** `facets.types` trae 3 álbumes y 1 canción

#### Scenario: Biblioteca vacía
- **WHEN** una persona sin valoraciones pide la lista
- **THEN** `facets.stars` trae diez entradas con `count` 0 y `facets.types` trae 0 y 0

### Requirement: Filtro de valoraciones sin afinar
`GET /api/me/ratings` SHALL aceptar `untuned=true` para devolver solo las valoraciones sin puntaje 1–100,
combinable con los demás filtros, el orden y la paginación. Sin el parámetro SHALL comportarse como hoy. Cualquier
otro valor SHALL responder `400` con código `VALIDATION_ERROR`. `total`, `counts` y las facetas SHALL respetar el
filtro, igual que `items`. El filtro NO SHALL reflejarse en la URL de la página: lo usa la bandeja «Por afinar».

#### Scenario: Solo sin puntaje
- **WHEN** una persona con 14 valoraciones con puntaje y 21 sin puntaje pide `untuned=true&sort=best`
- **THEN** recibe solo las 21 sin puntaje, de más a menos estrellas, y `total` es 21

#### Scenario: Combinado con tipo
- **WHEN** pide `untuned=true&type=recording`
- **THEN** recibe solo canciones sin puntaje

#### Scenario: Valor inválido
- **WHEN** pide `untuned=yes`
- **THEN** la API responde `400` con código `VALIDATION_ERROR`

### Requirement: Faceta de la escala
La respuesta de `GET /api/me/ratings` SHALL incluir `facets.scale`, calculada con **todos** los filtros vigentes
(como `items` y `total`): `scores`, la lista de valores de puntaje usados `{ value, count }` de menor a mayor y solo
con `count` mayor que 0; `levels`, la cantidad por cada uno de los siete niveles (`veryHigh` … `veryLow`, con 0 si no
hay), donde una valoración sin puntaje cuenta en el nivel de su banda de estrellas; y `untuned`, la cantidad sin
puntaje. SHALL cumplirse que la suma de `levels` y la suma de `scores` más `untuned` son iguales a `total`. La faceta
SHALL salir de la misma consulta agrupada que `facets.stars` y `facets.types`, sin agregar consultas por pedido.
`facets.years`, `facets.stars`, `facets.types`, `total`, `counts` e `items` NO SHALL cambiar.

#### Scenario: Puntajes y niveles
- **WHEN** una persona tiene puntajes 99, 86, 86 y 72 y dos valoraciones de 3★ sin puntaje
- **THEN** `scores` es `[{72,1},{86,2},{99,1}]`, `levels` trae veryHigh 1, high 2, upperMid 1, lowerMid 2 y el resto
  0, y `untuned` es 2

#### Scenario: Respeta el filtro de estrellas
- **WHEN** filtra por 5 estrellas
- **THEN** `facets.scale` cuenta solo las de 5★, mientras `facets.stars` sigue reportando todos los valores

#### Scenario: Biblioteca vacía
- **WHEN** una persona sin valoraciones pide la lista
- **THEN** `scores` es vacío, los siete niveles valen 0 y `untuned` es 0

### Requirement: Bandeja «Por afinar»
`/me/ratings` SHALL mostrar, entre «Tu escala» y la barra de filtros, una bandeja plegable «Por afinar» con la
cantidad de valoraciones sin puntaje del conjunto visible. SHALL estar cerrada por defecto, abrirse y cerrarse desde
su encabezado (un botón con `aria-expanded`) o desde el contador de «Tu escala», y ocultarse cuando no hay nada sin
afinar. Al abrirse SHALL pedir y mostrar hasta seis valoraciones sin puntaje del conjunto visible, de más a menos
estrellas, cada una con su carátula, título y artista (que enlazan a su ficha), sus estrellas y las diez cifras de
la banda que permiten sus estrellas. Elegir una cifra SHALL guardar estrellas y puntaje; al guardar, la valoración
SHALL salir de la bandeja, actualizarse en la lista si está cargada (sin reordenar), ajustar «Tu escala» aunque no
esté cargada, anunciarse en la región de estado de la página y dejar su lugar a la siguiente sin puntaje. El foco
SHALL pasar a la primera cifra de la tarjeta siguiente o, si no queda ninguna, al encabezado. Si guardar falla, la
tarjeta SHALL quedar con el aviso «No pudimos guardar el puntaje» (`role="alert"`) y nada cambia. La bandeja no
pide nada mientras está cerrada.

#### Scenario: Abrir la bandeja
- **WHEN** una persona con 21 valoraciones sin puntaje abre «Por afinar»
- **THEN** ve las seis de más estrellas, cada una con las diez cifras de su banda (p. ej. 91 a 100 para 5★)

#### Scenario: Afinar desde la bandeja
- **WHEN** elige 96 en una valoración de 5★
- **THEN** se guardan 5★ y 96, la tarjeta sale, entra la séptima, el contador baja a 20, la Ficha de esa valoración
  en el muro muestra 96 y la lista no cambia de orden

#### Scenario: Desde el contador
- **WHEN** pulsa «21 sin afinar» en «Tu escala»
- **THEN** la bandeja se abre y recibe el foco

#### Scenario: Respeta los filtros
- **WHEN** filtra por tipo «Álbumes» y abre la bandeja
- **THEN** la bandeja muestra solo álbumes sin puntaje

#### Scenario: Falla al guardar
- **WHEN** guardar el puntaje falla
- **THEN** la tarjeta sigue en la bandeja con el aviso y ni la lista ni «Tu escala» cambian

#### Scenario: Nada por afinar
- **WHEN** todas las valoraciones del conjunto visible tienen puntaje
- **THEN** la bandeja no aparece

