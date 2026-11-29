# advanced-search-filters Specification

## Purpose
Búsqueda avanzada en su propia página `/search/advanced`, al estilo de Metal Archives: pestañas Artistas, Álbumes y Canciones, cada una con su formulario GET que escribe la URL; el nombre o título es un campo opcional con coincidencia exacta; cada campo (países, ciudad, inicio y estado del artista; artista, años y tipos del álbum; artista, álbum, tipos y duración de la canción) se aplica con el mismo criterio a la base local y a la consulta de MusicBrainz, con lectura tolerante de los criterios y cambio de pestaña con los campos equivalentes. El tipo de artista distingue Grupo, Solista (buscado como un grupo, también en MusicBrainz) y Otras personas (integrantes, producción, músicos de sesión). Los campos que MusicBrainz no indexa (actividad, rol de Otras personas, género, premios y país del artista en Álbumes) y el tipo Otras personas resuelven la búsqueda solo con el catálogo, paginada y con aviso.
## Requirements
### Requirement: Página de búsqueda avanzada con pestañas

La aplicación SHALL ofrecer `/search/advanced` con tres pestañas, **Artistas**, **Álbumes** y **Canciones**, elegidas por
`type` (`artist` | `album` | `song`; ausente o desconocido → `artist`). Cada pestaña SHALL ser un enlace en forma de
pastilla, como las pestañas de `/search`, y la activa SHALL marcarse con `aria-current="page"`. La página SHALL usar el
marco de 88rem del resto del sitio y un título de página visible. Debajo de las pestañas SHALL mostrarse el formulario del
tipo activo y, si hay algún criterio, los resultados con la misma presentación que `/search`. Sin ningún criterio, la página
SHALL mostrar solo el formulario y SHALL NOT consultar MusicBrainz ni la base.

#### Scenario: Abrir la página
- **WHEN** una persona abre `/search/advanced`
- **THEN** ve la pestaña Artistas activa con su formulario vacío y ningún resultado

#### Scenario: Pestaña por URL
- **WHEN** una persona abre `/search/advanced?type=song&q=hallelujah`
- **THEN** ve la pestaña Canciones activa, el título prellenado con `hallelujah` y los resultados de canciones

#### Scenario: Marco del sitio
- **WHEN** una persona abre `/search/advanced` en 1440 px
- **THEN** el contenido usa el mismo marco que `/search` y la pestaña activa es una pastilla marcada

### Requirement: Formulario por entidad que escribe la URL

Cada pestaña SHALL tener su propio formulario `GET` hacia `/search/advanced`, con los campos de su entidad, el botón
**Buscar** y, cuando hay al menos un criterio, **Limpiar**. Al buscar, la página SHALL navegar a una URL con solo los campos que tienen valor; los campos
múltiples SHALL ir como parámetros repetidos. Sin JavaScript el formulario SHALL seguir funcionando y el servidor SHALL
tratar un parámetro vacío como ausente. **Limpiar** SHALL navegar a `/search/advanced?type=<tipo>`. El formulario SHALL
mostrar siempre los valores de la URL.

#### Scenario: Buscar con varios campos
- **WHEN** una persona en Artistas elige Chile y Argentina, escribe 1980 en "desde" y deja el nombre vacío
- **THEN** la página navega a `/search/advanced?type=artist&country=CL&country=AR&beginFrom=1980`

#### Scenario: Limpiar
- **WHEN** una persona pulsa **Limpiar** en Álbumes con varios campos llenos
- **THEN** la página navega a `/search/advanced?type=album` y el formulario queda vacío

### Requirement: Campos de Artistas

La pestaña Artistas SHALL ofrecer: **Nombre** (`q`) con **Coincidencia exacta** (`exact=1`), **Tipo** (cualquiera,
grupo, solista u otras personas: `artistType=group|solo|other`, con la ayuda "Integrantes, producción, músicos de
sesión" en Otras personas), **País** (uno o varios: `country`), **Ciudad o región** (`area`, lugar de nacimiento o
formación), **Año de nacimiento o formación** desde/hasta (`beginFrom`, `beginTo`) y **Estado** (`ended=0` en actividad,
`ended=1` ya no). La etiqueta del año SHALL seguir al tipo elegido: "Año de nacimiento" con Solista u Otras personas,
"Año de formación" con Grupo y "Año de nacimiento o formación" sin tipo, con el mismo parámetro y el mismo criterio.
Cada uno de estos campos SHALL aplicarse a las coincidencias locales y, salvo con Otras personas, a la consulta a
MusicBrainz. Además SHALL ofrecer los campos del catálogo de "Período de actividad", "Rol de una persona", "Género" y
"Premios".

#### Scenario: Grupos chilenos de los 80
- **WHEN** una persona busca en Artistas con `artistType=group`, `country=CL`, `beginFrom=1980` y `beginTo=1989`, sin
  nombre
- **THEN** ve grupos chilenos formados en esa década, como Los Prisioneros y La Ley

#### Scenario: Ciudad
- **WHEN** una persona busca en Artistas con `area=La Plata` y `artistType=group`
- **THEN** ve grupos formados en La Plata, como Patricio Rey y sus Redonditos de Ricota

#### Scenario: Nombre exacto
- **WHEN** una persona busca `Kiss` en Artistas con `exact=1`
- **THEN** solo ve artistas llamados exactamente "Kiss" y no "Kiss Kiss" ni "Kissin' Dynamite"

#### Scenario: Etiqueta según el tipo
- **WHEN** una persona elige Solista en el campo Tipo
- **THEN** el campo de año se llama "Año de nacimiento", y al elegir Grupo pasa a "Año de formación", sin recargar la
  página

### Requirement: Campos de Álbumes

La pestaña Álbumes SHALL ofrecer: **Título** (`q`) con **Coincidencia exacta** (`exact=1`), **Artista** (`artist`) con
**Coincidencia exacta** (`artistExact=1`), **Año** desde/hasta (`yearFrom`, `yearTo`) y **Tipo de lanzamiento** (una o
varias categorías: `category`). Cada uno de estos campos SHALL aplicarse a las coincidencias locales y a la consulta a
MusicBrainz. Además SHALL ofrecer los campos del catálogo de "Género", "Premios" y "País del artista en Álbumes".

#### Scenario: Discos de estudio de un período
- **WHEN** una persona busca en Álbumes con `artist=Iron Maiden`, `artistExact=1`, `yearFrom=1983`, `yearTo=1986` y
  `category=studio`, sin título
- **THEN** ve *Piece of Mind*, *Powerslave* y *Somewhere in Time*, y ningún directo ni recopilación

#### Scenario: Varios tipos
- **WHEN** una persona busca en Álbumes con `artist=Kiss`, `category=live_other` y `category=compilation`
- **THEN** ve directos y recopilaciones de Kiss y ningún disco de estudio

#### Scenario: Título exacto
- **WHEN** una persona busca `Powerslave` en Álbumes con `exact=1`
- **THEN** ve los álbumes titulados exactamente "Powerslave" y no "Powerslave / Single Collection 2"

### Requirement: Campos de Canciones

La pestaña Canciones SHALL ofrecer: **Título** (`q`) con **Coincidencia exacta** (`exact=1`), **Artista** (`artist`) con
**Coincidencia exacta** (`artistExact=1`), **Álbum** (`album`) con **Coincidencia exacta** (`albumExact=1`), **Tipo de
lanzamiento** (`category`, una o varias, sobre los álbumes donde aparece) y **Duración** mínima/máxima (`durMin`,
`durMax`). Con `artist`, la búsqueda SHALL tomar ese artista como intérprete sin detectar la interpretación. Sin título,
SHALL NOT aplicarse el filtro de relevancia del título.

#### Scenario: Canciones de un álbum
- **WHEN** una persona busca en Canciones con `artist=Jeff Buckley` y `album=Grace`, sin título
- **THEN** ve canciones de Jeff Buckley que aparecen en *Grace*, como *Hallelujah* y *Last Goodbye*

#### Scenario: Solo versiones de estudio
- **WHEN** una persona busca `hallelujah` en Canciones con `artist=Jeff Buckley` y `category=studio`
- **THEN** los grupos se forman con grabaciones que aparecen en discos de estudio

### Requirement: Nombre o título opcional

En las tres pestañas, `q` SHALL ser opcional: basta con cualquier otro campo con valor para buscar. Sin nombre ni título,
la consulta a MusicBrainz SHALL armarse solo con cláusulas de campo y las coincidencias locales SHALL pedirse solo por los
criterios. Sin ningún criterio, SHALL NOT buscarse.

#### Scenario: Solo país
- **WHEN** una persona busca en Artistas con `country=CL` y nada más
- **THEN** la página muestra artistas de Chile y ofrece "Cargar más"

#### Scenario: Sin criterios
- **WHEN** una persona abre `/search/advanced?type=album` sin ningún campo
- **THEN** la página muestra el formulario y ningún resultado, sin consultar MusicBrainz

### Requirement: Coincidencia exacta

Con la casilla de coincidencia exacta activa, un campo SHALL coincidir solo con nombres o títulos iguales al texto
normalizado (sin distinguir mayúsculas, acentos ni espacios extra). En Álbumes y Canciones, `artistExact` SHALL exigir que
algún artista principal acreditado se llame exactamente así. Sin la casilla, el campo coincide por palabras completas
(artista, álbum) o de forma tolerante (nombre, título), como en la búsqueda rápida.

#### Scenario: Artista exacto
- **WHEN** una persona busca en Álbumes con `artist=Queen` y `artistExact=1`
- **THEN** no ve discos de Queensrÿche ni de Queens of the Stone Age

### Requirement: Cambiar de pestaña conserva los campos equivalentes

Las pestañas SHALL enlazar a su tipo conservando solo los parámetros que significan lo mismo en el destino: `artist`,
`artistExact` y `category` entre Álbumes y Canciones; `genre`, `award` y `awardWon` entre Artistas y Álbumes. `q` SHALL
NOT conservarse al cambiar de pestaña.

#### Scenario: De Canciones a Álbumes
- **WHEN** una persona en `/search/advanced?type=song&q=hallelujah&artist=Jeff%20Buckley&durMax=420` pulsa la pestaña
  Álbumes
- **THEN** la página navega a `/search/advanced?type=album&artist=Jeff+Buckley`

#### Scenario: De Artistas a Álbumes con género
- **WHEN** una persona en `/search/advanced?type=artist&country=CL&genre=rock&award=any` pulsa la pestaña Álbumes
- **THEN** la página navega a `/search/advanced?type=album&genre=rock&award=any`

### Requirement: Lectura tolerante de los criterios

La página y el endpoint SHALL interpretar los criterios con un único lector. Un valor inválido (país que no son dos
letras, año fuera de 1000–2100 en Artistas o de 1900–2100 en Álbumes, duración fuera de 0–7200 s o que no es `m:ss`,
`ended` distinto de `0`/`1`, categoría desconocida, texto vacío o de más de 200 caracteres) SHALL ignorarse sin error.
Los países SHALL pasarse a mayúsculas. Las listas SHALL quedar sin repetidos y con como máximo 10 valores. Si en un rango
el desde es mayor que el hasta, SHALL intercambiarse. Un parámetro que no corresponde al tipo SHALL ignorarse. Una
bandera de coincidencia exacta sin su campo SHALL ignorarse.

#### Scenario: Valores mezclados
- **WHEN** una persona abre `/search/advanced?type=artist&country=cl&country=Chile&country=CL&beginFrom=1989&beginTo=1980`
- **THEN** la búsqueda usa `country=CL` una vez y el rango 1980–1989

#### Scenario: Exacto sin campo
- **WHEN** una persona abre `/search/advanced?type=album&artistExact=1&yearFrom=1983`
- **THEN** la búsqueda filtra por año y no exige ningún artista

### Requirement: Cada campo con el mismo criterio en las dos fuentes

Cada campo que no es del catálogo SHALL traducirse a una condición sobre la base local y a una cláusula de la consulta de
MusicBrainz con el mismo significado: `type` (`solo` como `person`), `country`, `beginarea`, `begin` y `ended` en
artistas; `releasegroup`, `artist`, `firstreleasedate`, `primarytype` y `secondarytype` en release-groups; `recording`,
`artist`, `release`, `primarytype`, `secondarytype` y `dur` en recordings. Los textos SHALL escaparse para Lucene, y
`area` SHALL ir sin acentos. Una fila sin el dato que pide un campo SHALL NOT coincidir. En Artistas, la fila local y la
de MusicBrainz SHALL fusionarse por `mbid` antes de filtrar. Ningún campo SHALL sumar solicitudes a MusicBrainz más allá
del presupuesto por tipo. Los campos del catálogo (`activeFrom`, `activeTo`, `role`, `genre`, `award`, `awardWon`,
`artistCountry`) y el tipo `artistType=other` no tienen cláusula en MusicBrainz: con alguno de ellos, la búsqueda SHALL
seguir "Modo solo catálogo".

#### Scenario: Una sola solicitud sin nombre
- **WHEN** una persona busca en Artistas con `country=CL` y `beginFrom=1980` y la caché fría
- **THEN** se emite exactamente una solicitud a MusicBrainz, con la consulta `country:(CL) AND begin:[1980 TO *]` sin
  texto libre

#### Scenario: Dato local faltante que MusicBrainz conoce
- **WHEN** un artista local sin ciudad coincide con un resultado de MusicBrainz formado en La Plata y el campo es
  `area=La Plata`
- **THEN** el artista aparece en los resultados

#### Scenario: Campo del catálogo sin MusicBrainz
- **WHEN** una persona busca en Artistas con `country=CL` y `genre=rock`
- **THEN** no se emite ninguna solicitud a MusicBrainz y los resultados salen de la base propia

### Requirement: Barra de criterios con el formulario recogido

Con una búsqueda en curso, `/search/advanced` SHALL mostrar sobre los resultados una pastilla por criterio activo (un
rango es una pastilla; cada país y cada tipo de lanzamiento, una) y **Quitar todo**, que lleva a la pestaña sin campos.
Cada pastilla SHALL ser un enlace a la misma búsqueda sin ese criterio (quitar un texto quita también su coincidencia
exacta); quitar el último criterio SHALL llevar a la pestaña sin campos. Desde `lg`, los filtros SHALL verse siempre
abiertos en su columna y SHALL NOT recogerse. Por debajo de `lg`, los filtros SHALL NOT verse en la página: la barra SHALL
empezar con un botón **Filtros · N**, donde N es la cantidad de criterios de la búsqueda en curso sin contar el campo
principal, que abre la hoja de filtros con los valores de la URL. Sin búsqueda, por debajo de `lg` la barra SHALL mostrar
solo **Filtros**.

#### Scenario: Buscar en escritorio
- **WHEN** una persona en 1440 px busca grupos de Chile con inicio entre 1980 y 1989
- **THEN** ve la columna de filtros abierta, con Tipo de artista, Origen y Época desplegados, y a su derecha las pastillas
  "Grupo", "Chile" e "Inicio 1980–1989", **Quitar todo** y los resultados

#### Scenario: Buscar recoge el formulario
- **WHEN** una persona en 390 px hace la misma búsqueda
- **THEN** ve el campo Nombre, la barra con **Filtros · 3**, las pastillas y **Quitar todo**, y los resultados debajo, sin
  los filtros

#### Scenario: Quitar un criterio
- **WHEN** una persona pulsa la pastilla "Chile" en esa búsqueda
- **THEN** la página navega a la misma búsqueda sin `country=CL`

#### Scenario: Quitar todo
- **WHEN** una persona pulsa **Quitar todo**
- **THEN** la página navega a la pestaña Artistas sin campos

#### Scenario: Editar
- **WHEN** una persona en 390 px pulsa **Filtros · 3**
- **THEN** la hoja de filtros se abre con los campos de la búsqueda en curso

### Requirement: Encabezado de resultados de la búsqueda avanzada

El encabezado de resultados SHALL mostrar la cifra total con separador de miles y lo que se cuenta: "grupos", "solistas"
o "personas" (Otras personas) si se filtró por tipo de artista, "artistas" si no; "álbumes"; "canciones". SHALL NOT
acotarse a "más de 1000" ni repetirse en el aviso de búsqueda amplia.

#### Scenario: Cifra de grupos
- **WHEN** una búsqueda de grupos de Chile formados entre 1980 y 1989 da 53 resultados
- **THEN** el encabezado dice "53 grupos"

#### Scenario: Cifra de solistas
- **WHEN** una búsqueda de solistas de Chile da 120 resultados
- **THEN** el encabezado dice "120 solistas"

### Requirement: Sin coincidencias en la búsqueda avanzada

Sin resultados, la página SHALL ofrecer un enlace por criterio activo que lleva a la búsqueda sin ese criterio y, con 2 a
4 criterios, la cantidad de resultados que daría, que SHALL llegar sin retrasar el resto del estado. Con un nombre o
título, SHALL ofrecer la misma búsqueda en `/search`, que tolera errores de escritura. Con un único criterio SHALL
ofrecer **Limpiar**.

#### Scenario: Nombre inexistente con país
- **WHEN** una persona busca en Artistas el nombre `zzqxv blorp` con Chile y no hay resultados
- **THEN** ve "Sin «zzqxv blorp»" y "Sin Chile" con sus cifras y "Buscar «zzqxv blorp» en la búsqueda rápida"

### Requirement: Búsqueda amplia sugiere campos

Sin nombre ni título y con más de 500 resultados, la página SHALL avisar que solo se muestran los primeros y SHALL sugerir
hasta tres campos sin valor que acotan el tipo (Artistas: país, año de inicio, tipo; Álbumes: año de lanzamiento,
artista; Canciones: artista, álbum, duración). Cada sugerencia SHALL abrir los filtros y la sección de ese campo, y SHALL
poner el foco en ese campo.

#### Scenario: Solo directos
- **WHEN** una persona busca en Álbumes solo "Directos y otros"
- **THEN** ve "14.514 álbumes" y el aviso con "Año de lanzamiento" y "Artista"; al pulsar "Artista", la sección Artista
  se abre y el foco pasa a su campo

#### Scenario: Error en una sección cerrada
- **WHEN** una persona escribe "19" en "desde" de Año, cierra la sección Lanzamiento y pulsa **Aplicar**
- **THEN** la sección Lanzamiento se abre y muestra el error del campo

### Requirement: Canciones sin título en lista simple

En la pestaña Canciones sin título, los resultados SHALL mostrarse como una lista simple de canciones, sin el bloque de
mejor coincidencia con los álbumes de la primera.

#### Scenario: Canciones largas de un artista
- **WHEN** una persona busca canciones de Radiohead de 7:00 o más, sin título
- **THEN** ve la lista de canciones, sin "Álbumes que contienen…"

### Requirement: Formulario agrupado

El formulario de cada pestaña SHALL tener un **campo principal** (Nombre en Artistas; Título en Álbumes y Canciones) con
su casilla de coincidencia exacta y el botón **Buscar**, sobre los resultados o la introducción. El resto de los campos
SHALL ir en grupos con nombre: Artistas en **Tipo de artista** (tipo, rol), **Origen** (país, ciudad o región), **Época** (año de
nacimiento o formación, estado) y **Del catálogo** (activo entre, género, premios); Álbumes en **Artista** (artista),
**Lanzamiento** (año, tipo) y **Del catálogo** (género, país del artista, premios); Canciones en **Artista y álbum**
(artista, álbum) y **Lanzamiento** (tipo, duración). El campo principal y los grupos SHALL ser un solo formulario GET: sin
JavaScript se envían juntos y con los mismos parámetros que antes.

Desde `lg`, los grupos SHALL ir en una columna a la izquierda de los resultados, fija bajo la cabecera, con los campos uno
por fila. Cada grupo SHALL ser una sección plegable cuyo título muestra la cantidad de criterios activos del grupo. Una
sección SHALL abrirse sola si tiene un campo con valor y, sin búsqueda, SHALL abrirse las dos primeras. Por debajo de `lg`,
los grupos SHALL ir uno debajo del otro, con los campos en dos columnas desde `md`.

El grupo **Del catálogo** SHALL llevar junto a su título una etiqueta visible "solo lo ya cargado" y una ayuda legible que
diga que esos campos buscan solo en lo que ya está en el catálogo. Las elecciones de pocas opciones SHALL verse como
pastillas sin abrir un desplegable: **Tipo** de artista (Cualquiera, Grupo, Solista, Otras personas) y **Estado**
(Cualquiera, En actividad, Ya no en actividad) como botones de radio, y **Tipo de lanzamiento** como casillas. Todas
SHALL poder usarse con teclado y enviarse como campos del formulario también sin JavaScript. Con JavaScript, una elección
en Cualquiera no se envía.

Los campos de texto, los selectores y el selector de países SHALL tener el mismo alto y la misma tipografía. La casilla de
coincidencia exacta SHALL ir debajo de su campo. La etiqueta SHALL ir arriba y la ayuda debajo del control. En los rangos,
"desde" y "hasta" SHALL ir en el texto de ejemplo de cada control. Los campos SHALL tener un fondo más oscuro que la
tarjeta. Las casillas SHALL ser oscuras hasta marcarlas. Un selector sin elección SHALL mostrar su texto atenuado, como un
texto de ejemplo. Los títulos de grupo SHALL NOT usar el color de acento; solo la cantidad de criterios activos puede
usarlo. Ningún texto del formulario (ayudas, contadores, leyendas) SHALL medir menos de 12 px.

#### Scenario: Grupos de Artistas
- **WHEN** una persona abre la pestaña Artistas en 1440 px
- **THEN** ve el campo Nombre con Buscar sobre la introducción, y a la izquierda las secciones Tipo de artista, Origen, Época y Del
  catálogo, con Tipo de artista y Origen abiertas

#### Scenario: Sección con valor
- **WHEN** una persona abre `/search/advanced?type=album&genre=rock`
- **THEN** la sección Del catálogo está abierta y su título muestra 1 criterio

#### Scenario: Ayuda del grupo del catálogo
- **WHEN** una persona abre la sección Del catálogo de la pestaña Álbumes
- **THEN** ve la etiqueta "solo lo ya cargado", Género, País del artista y Premios, y la ayuda que explica que solo buscan
  en lo que ya está en el catálogo

#### Scenario: Un solo formulario
- **WHEN** una persona escribe "Los Prisioneros" en Nombre, marca Grupo en la columna y pulsa **Aplicar**
- **THEN** la URL lleva `q=Los+Prisioneros` y `artistType=group`, también sin JavaScript

#### Scenario: Grupo de tres campos
- **WHEN** una persona abre la sección Del catálogo de la pestaña Álbumes en 1440 px
- **THEN** Género, País del artista y Premios quedan uno por fila en la columna, sin celdas vacías

#### Scenario: Tipo como pastillas
- **WHEN** una persona en Artistas elige la pastilla Grupo
- **THEN** la pastilla queda marcada, el año pasa a llamarse "Año de formación" y al buscar la URL lleva `artistType=group`

#### Scenario: Sin JavaScript
- **WHEN** una persona sin JavaScript marca Grupo y En actividad y envía el formulario
- **THEN** la URL lleva `artistType=group` y `ended=0`; una elección en Cualquiera llega vacía y el servidor la ignora,
  como con el desplegable anterior

#### Scenario: Tipo de lanzamiento
- **WHEN** una persona en Álbumes marca las pastillas De estudio y Directos y otros
- **THEN** ambas quedan marcadas y la búsqueda lleva `category=studio&category=live_other`

### Requirement: Envío fijo en móvil con cantidad de criterios

El pie de los filtros SHALL mostrar cuántos criterios tiene el formulario, incluido el campo principal, contados como en
la barra de criterios. La cifra SHALL actualizarse al cambiar cualquier campo, también el principal. Junto a la cifra, el
pie SHALL ofrecer **Aplicar**, que envía el formulario, y con algún criterio, **Quitar todo**. Sin criterios, la cifra
SHALL NOT verse (solo la anuncian los lectores de pantalla) y el pie SHALL NOT ofrecer **Quitar todo**. Desde `lg`, el pie
SHALL quedar visible al final de la columna de filtros aunque sus secciones se desplacen. Por debajo de `lg` SHALL quedar
visible al final de la hoja de filtros aunque sus secciones se desplacen.

#### Scenario: Contar criterios
- **WHEN** una persona en Artistas elige Grupo, agrega Chile y escribe 1980 en "desde"
- **THEN** el pie dice "3 criterios"

#### Scenario: Contar el campo principal
- **WHEN** una persona escribe un nombre en el campo principal
- **THEN** la cifra del pie suma ese criterio

#### Scenario: Sin criterios
- **WHEN** una persona abre una pestaña con el formulario vacío
- **THEN** el pie muestra solo **Aplicar**

### Requirement: Validación en español

Con JavaScript, el formulario SHALL validar antes de navegar: los años SHALL tener 4 dígitos dentro del rango del campo,
"desde" SHALL NOT ser posterior a "hasta" y la duración SHALL escribirse como `m:ss` o minutos. Con un error, SHALL NOT
navegar: SHALL mostrar el mensaje bajo el grupo del campo, marcarlo con `aria-invalid` y enfocar el primer campo con
error. Sin JavaScript SHALL conservarse la validación del navegador.

#### Scenario: Rango invertido
- **WHEN** una persona escribe 1990 en "desde" y 1980 en "hasta" del año de inicio y pulsa Buscar
- **THEN** la página no navega y ve "«Desde» no puede ser posterior a «Hasta»" bajo el año de inicio

### Requirement: Aviso de valores ignorados

Si la URL trae, para un campo del tipo activo, un valor que la búsqueda no reconoce, la página SHALL avisar qué
`campo=valor` se ignoró, además de buscar con el resto.

#### Scenario: Tipo de lanzamiento desconocido
- **WHEN** una persona abre `/search/advanced?type=album&category=live&yearFrom=1994`
- **THEN** ve el aviso con `category=live` y los resultados de 1994

### Requirement: Ejemplos y búsquedas recientes sin campos

Sin campos, bajo el campo principal la página SHALL mostrar una introducción. Debajo SHALL ofrecer tres ejemplos de la
pestaña activa, cada uno con su título y sus criterios, que llevan a esa búsqueda, y las últimas búsquedas avanzadas
mostradas en ese navegador (hasta 5, sin repetir, cada una con su pestaña y sus criterios), con opción de quitarlas. La
introducción explica que se combinan filtros o se escribe un nombre, y que los campos del catálogo miran solo lo cargado.
Las recientes SHALL guardarse solo en el navegador y la página SHALL funcionar si el almacenamiento no está disponible.

#### Scenario: Ejemplo de Artistas
- **WHEN** una persona abre `/search/advanced` y pulsa "Bandas chilenas de los 80"
- **THEN** la página busca grupos de Chile con inicio entre 1980 y 1989

#### Scenario: Reciente
- **WHEN** una persona buscó grupos de Chile y vuelve a `/search/advanced`
- **THEN** ve esa búsqueda entre las recientes con "Grupo · Chile"

#### Scenario: Introducción en escritorio
- **WHEN** una persona abre `/search/advanced` en 1440 px
- **THEN** ve la introducción, los ejemplos y las recientes a la derecha de la columna de filtros

### Requirement: Datos filtrados destacados

En `/search/advanced`, cada fila de resultados SHALL destacar los datos que la búsqueda filtró: en Artistas, el tipo, el
país, la ciudad o región y los años (con un filtro de año de inicio o de estado); en Álbumes, el artista, el tipo y el
año de lanzamiento; en Canciones, el artista, el álbum y la duración. `/search` SHALL NOT destacar nada.

#### Scenario: Grupos de Chile de los 80
- **WHEN** una persona busca grupos de Chile con inicio entre 1980 y 1989
- **THEN** en cada fila "Grupo", "Chile" y los años se ven destacados

### Requirement: Vista Tabla de los resultados

Con resultados y en pantallas anchas, `/search/advanced` SHALL ofrecer las vistas **Lista** (por defecto) y **Tabla**. La
tabla SHALL tener una fila por resultado y estas columnas: Artistas: Nombre, Tipo, País, Ciudad o región, Años, Discos;
Álbumes: Título, Artista, Tipo, Año, Media, Tú; Canciones: Título, Artista, Duración. Las columnas de los criterios de la
búsqueda SHALL marcarse. La elección SHALL recordarse en el navegador y la página SHALL funcionar si el almacenamiento no
está disponible. "Cargar más" SHALL agregar los resultados en la misma vista. En pantallas angostas SHALL verse siempre
la lista. La tabla SHALL NOT ordenarse por columna.

#### Scenario: Elegir Tabla
- **WHEN** una persona elige Tabla en una búsqueda de álbumes de Pink Floyd de los 70 y luego busca otra cosa
- **THEN** ve la tabla con las columnas Artista, Tipo y Año marcadas, y la búsqueda nueva también en Tabla

#### Scenario: Teléfono
- **WHEN** una persona que eligió Tabla abre la búsqueda en un teléfono
- **THEN** ve la lista

### Requirement: Modo solo catálogo

Si la búsqueda tiene algún campo del catálogo, SHALL resolverse solo con la base propia, con todos sus criterios (también
los que tienen cláusula en MusicBrainz) aplicados en SQL, sin solicitudes a MusicBrainz ni stubs nuevos. Los resultados
SHALL tener un orden estable (con nombre o título, por nivel de coincidencia y similitud; sin él, Artistas primero los de
discografía explorada y luego por nombre, Álbumes como sin texto), la cifra total exacta y "Cargar más" de 25 en 25. El encabezado
de resultados SHALL avisar "Solo artistas del catálogo" o "Solo álbumes del catálogo", con una explicación de que no se
consultó MusicBrainz. Cada página SHALL resolverse en 150 ms o menos (mediana, base de scratch).

#### Scenario: Aviso
- **WHEN** una persona busca álbumes de rock de Chile
- **THEN** la página dice "Solo álbumes del catálogo" y no se consultó MusicBrainz

#### Scenario: Cargar más
- **WHEN** una búsqueda solo del catálogo tiene 80 resultados
- **THEN** la página muestra 25, la cifra 80 y "Cargar más", que agrega los siguientes 25 sin repetir

#### Scenario: Sin campos del catálogo no cambia
- **WHEN** una persona busca grupos de Chile formados entre 1980 y 1989
- **THEN** la búsqueda consulta MusicBrainz como siempre y no aparece el aviso

### Requirement: Período de actividad

En Artistas, **Activo entre** desde/hasta (`activeFrom`, `activeTo`, años de 1900 a 2100) SHALL coincidir con los
artistas cuyo período de actividad se solapa con ese rango. El período SHALL ser del año del primer al último disco con
el artista como principal, y SHALL llegar hasta el año en curso si el artista no consta como separado o fallecido. Solo
los artistas con la discografía explorada SHALL tener período: los demás SHALL NOT coincidir. Con Otras personas, el
formulario SHALL NOT ofrecer "Activo entre" y `activeFrom`/`activeTo` SHALL ignorarse. Las filas SHALL mostrar el
período ("Activo desde 2006", o "Activo 1979–1999" si terminó) y destacarlo; la vista Tabla SHALL sumar la columna
"Activo".

#### Scenario: Activos en los 80, no nacidos en los 80
- **WHEN** una persona busca Solista, Chile, activo entre 1980 y 1990
- **THEN** no ve a Javiera Mena (nacida en 1983, primer disco en 2006)

#### Scenario: Sigue en actividad
- **WHEN** una persona busca artistas activos entre 2020 y 2025 y un grupo publicó su último disco en 2015 pero no consta
  como separado
- **THEN** el grupo aparece, con el período hasta hoy

#### Scenario: Discografía sin explorar
- **WHEN** un artista del catálogo nunca tuvo su discografía explorada
- **THEN** no aparece en una búsqueda por actividad

#### Scenario: Actividad con Otras personas
- **WHEN** una persona abre `/search/advanced?type=artist&artistType=other&activeFrom=1980`
- **THEN** la búsqueda ignora la actividad y el formulario no muestra "Activo entre"

### Requirement: Rol de una persona

En Artistas, con Tipo Otras personas, **Rol** (`role`) SHALL ofrecer: Cualquiera (sin parámetro), **Integrante de una
banda** (`member`), **Producción o técnica** (`producer`: créditos de personal de producción, ingeniería, mezcla,
grabación, programación o arreglos) y **Músico invitado o de sesión** (`musician`: créditos de instrumento o voz en discos
donde no es artista principal). Sin Tipo Otras personas, `role` SHALL ignorarse, y el formulario SHALL mostrar Rol solo
con Otras personas.

#### Scenario: Solo con discos propios
- **WHEN** una persona busca Otras personas, sin rol, y el catálogo tiene integrantes con y sin discos a su nombre
- **THEN** solo ve a los que no tienen discos a su nombre; quien sí los tiene se busca con Solista

#### Scenario: Integrantes con carrera solista
- **WHEN** una persona busca Otras personas con Integrante de una banda y el nombre de un integrante que también tiene
  discos propios
- **THEN** lo ve en los resultados

#### Scenario: Buscar al productor
- **WHEN** una persona busca Otras personas con Producción o técnica y el nombre de un productor del catálogo sin discos
  propios
- **THEN** lo ve en los resultados, y con Solista en modo solo catálogo no

#### Scenario: Rol sin persona
- **WHEN** una persona abre `/search/advanced?type=artist&artistType=group&role=member`
- **THEN** la búsqueda ignora el rol y sigue el modo habitual

### Requirement: Integrante de una banda en los resultados

En los resultados de Artistas (en `/search` y en `/search/advanced`, con o sin campos del catálogo), una persona que es
integrante de alguna banda del catálogo SHALL mostrar "Integrante de <banda>", con la banda de más actividad y "y N más"
si son varias. SHALL resolverse con una lectura por página y SHALL NOT cambiar el orden ni el filtrado.

#### Scenario: Integrante en una búsqueda sin rol
- **WHEN** una persona busca `Dave Grohl` en Artistas, sin rol
- **THEN** su fila dice "Integrante de" con una de sus bandas y cuántas más tiene en el catálogo

### Requirement: Género

En Artistas y Álbumes, **Género** (`genre`, el slug de un género visible de la taxonomía propia) SHALL coincidir con ese
género y sus subgéneros: en Álbumes, por el género efectivo del álbum (votos, semillas y herencia); en Artistas, por la
semilla del artista o por algún disco propio con ese género efectivo. El selector SHALL ser el buscador de géneros, con
un valor. Un slug desconocido u oculto SHALL ignorarse. Nunca se usan géneros ni tags de MusicBrainz.

#### Scenario: Subgéneros incluidos
- **WHEN** una persona busca álbumes con `genre=rock`
- **THEN** ve también álbumes de rock alternativo y de rock progresivo

#### Scenario: Slug inexistente
- **WHEN** una persona abre `/search/advanced?type=album&genre=zzz&yearFrom=1990`
- **THEN** la búsqueda ignora el género y filtra solo por año, con MusicBrainz

### Requirement: Premios

En Artistas y Álbumes, **Premios** (`award`: `any` o el slug de un premio o salón de la fama) SHALL coincidir con lo
nominado a ese premio, y con `awardWon=1` solo con lo que lo ganó (una entrada a un salón de la fama cuenta como
ganada). En Álbumes cuenta la nominación del álbum o de una grabación anclada en él; en Artistas, la del artista o la de
un álbum o grabación donde es artista principal. El selector SHALL listar los premios cargados. `awardWon` sin `award`
SHALL ignorarse.

#### Scenario: Ganadores del Grammy
- **WHEN** una persona busca álbumes con `award=grammy` y `awardWon=1`
- **THEN** ve solo álbumes que ganaron algún Grammy

#### Scenario: Cualquier premio
- **WHEN** una persona busca artistas de Reino Unido con `award=any`
- **THEN** ve artistas británicos con alguna nominación a cualquier premio del catálogo

### Requirement: País del artista en Álbumes

En Álbumes, **País del artista** (`artistCountry`, uno o varios códigos ISO 3166-1 alfa-2) SHALL coincidir con los
álbumes donde algún artista principal acreditado es de uno de esos países.

#### Scenario: Álbumes chilenos de los 90
- **WHEN** una persona busca álbumes con `artistCountry=CL`, `yearFrom=1990` y `yearTo=1999`
- **THEN** ve álbumes de artistas chilenos de esa década, como *Corazones* de Los Prisioneros

### Requirement: Campos del catálogo en la barra, el estado vacío y la tabla

Cada campo del catálogo SHALL tener su pastilla en la barra de criterios ("Activo 1980–1990", "Integrante de una
banda", "Rock y subgéneros", "Grammy · ganador", una por país del artista) que se quita como las demás, y SHALL contarse
en el envío fijo en móvil. El tipo SHALL mostrarse como "Grupo", "Solista" u "Otras personas"; quitar "Otras personas"
SHALL quitar también el rol. Sin resultados, el estado vacío SHALL ofrecer "Sin <campo>" también para los campos del
catálogo, y la cifra de esa búsqueda sin el campo. Las filas SHALL destacar el género y el país del artista filtrados en
Álbumes.

#### Scenario: Quitar el género
- **WHEN** una persona pulsa la pastilla "Rock y subgéneros" en una búsqueda de álbumes de rock de Chile
- **THEN** la página navega a la misma búsqueda sin `genre`

#### Scenario: Quitar Otras personas
- **WHEN** una persona pulsa la pastilla "Otras personas" en una búsqueda de Otras personas con Integrante de una banda
- **THEN** la página navega a la misma búsqueda sin `artistType` ni `role`

### Requirement: Solista y Otras personas

En Artistas, **Solista** (`artistType=solo`) SHALL buscarse como **Grupo**: en la base propia (`type = person`) y en
MusicBrainz (`type:person`), con los mismos campos, y SHALL descartar después de fusionar las personas cuya discografía
está explorada y no tienen ningún disco como artista principal; las demás personas SHALL conservarse. Con algún campo del
catálogo, Solista SHALL exigir al menos un disco propio en la base. **Otras personas** (`artistType=other`) SHALL
resolverse siempre en "Modo solo catálogo": sin rol, personas sin discos propios que tienen alguna pertenencia a una
banda o algún crédito de personal; con rol, las personas que cumplen ese rol, tengan o no discos propios.

#### Scenario: Buscar a una solista como a un grupo
- **WHEN** una persona busca `Madonna` en Artistas con Tipo Solista y la caché fría
- **THEN** se emite la consulta a MusicBrainz con `type:person` y Madonna aparece en los resultados

#### Scenario: Integrante sin carrera solista
- **WHEN** una persona del catálogo tiene la discografía explorada, ningún disco propio y es integrante de una banda
- **THEN** no aparece con Solista y sí con Otras personas

#### Scenario: Solista cargado como integrante
- **WHEN** una persona del catálogo es integrante de una banda, tiene la discografía sin explorar y MusicBrainz la
  devuelve para la búsqueda
- **THEN** aparece con Solista

#### Scenario: Otras personas no consulta MusicBrainz
- **WHEN** una persona busca en Artistas con Tipo Otras personas y Chile
- **THEN** no se emite ninguna solicitud a MusicBrainz y la página dice "Solo artistas del catálogo"

### Requirement: Tipos de persona anteriores en la URL

El lector de criterios SHALL aceptar los valores anteriores al cambio: `artistType=person` SHALL leerse como `solo`;
`artistType=person` con `role=own`, como `solo` sin rol; `artistType=person` con `role=member`, `producer` o `musician`,
como `other` con ese rol. `role=own` con cualquier otro tipo SHALL ignorarse.

#### Scenario: Enlace antiguo de integrantes
- **WHEN** una persona abre `/search/advanced?type=artist&artistType=person&role=member&country=CL`
- **THEN** la búsqueda es Otras personas, Integrante de una banda, Chile, y la barra muestra "Otras personas"

#### Scenario: Enlace antiguo de discografía propia
- **WHEN** una persona abre `/search/advanced?type=artist&artistType=person&role=own`
- **THEN** la búsqueda es Solista, sin rol

### Requirement: Hoja de filtros en el teléfono

Por debajo de `lg`, **Filtros** SHALL abrir los filtros como una hoja modal desde el borde inferior, de hasta el 85 % del
alto visible, con el título **Filtros**, un botón para cerrar, las secciones con desplazamiento propio y el pie con
**Aplicar**. La hoja SHALL ser el mismo formulario que la columna de escritorio. Mientras está abierta, el foco SHALL
quedar dentro de la hoja y la página de fondo SHALL NOT desplazarse. La hoja SHALL cerrarse con Escape, con el botón de
cerrar o pulsando fuera de ella, y al cerrarse el foco SHALL volver a **Filtros**. Una sugerencia de la búsqueda amplia
SHALL abrir la hoja con el foco en su campo. Sin JavaScript, **Filtros** SHALL abrir la hoja igualmente y **Aplicar**
SHALL enviar el formulario. Si la ventana pasa a `lg` con la hoja abierta, la hoja SHALL cerrarse y los filtros SHALL verse
en su columna.

#### Scenario: Abrir y aplicar
- **WHEN** una persona en 390 px pulsa **Filtros**, marca Grupo y pulsa **Aplicar**
- **THEN** la URL lleva `artistType=group`, la hoja se cierra y la barra dice **Filtros · 1**

#### Scenario: Cerrar con Escape
- **WHEN** una persona abre la hoja y pulsa Escape
- **THEN** la hoja se cierra, nada se envía y el foco vuelve a **Filtros**

#### Scenario: Foco atrapado
- **WHEN** una persona con la hoja abierta pulsa Tab desde **Aplicar**
- **THEN** el foco pasa al botón de cerrar de la hoja, no a la página de fondo

#### Scenario: Sugerencia
- **WHEN** una persona en 390 px busca en Álbumes solo "Directos y otros" y pulsa la sugerencia "Artista"
- **THEN** la hoja se abre con la sección Artista desplegada y el foco en su campo

#### Scenario: Sin JavaScript
- **WHEN** una persona sin JavaScript en 390 px pulsa **Filtros**, marca Grupo y pulsa **Aplicar**
- **THEN** la hoja se ve abierta y la URL resultante lleva `artistType=group`

### Requirement: Atajos de década

Bajo el rango de año de nacimiento o formación (Artistas) y el de año de lanzamiento (Álbumes), el formulario SHALL ofrecer
atajos de década (60s, 70s, 80s, 90s, 2000s, 2010s, 2020s). Un atajo SHALL llenar desde y hasta con el primer y el último
año de la década. Un atajo SHALL verse marcado (y anunciarse como pulsado) cuando desde y hasta coinciden exactamente con
su década, y pulsado de nuevo SHALL vaciar el rango. Los atajos SHALL actualizar la cifra de criterios como si se hubiera
escrito el rango, y SHALL NOT mostrarse sin JavaScript.

#### Scenario: Elegir una década
- **WHEN** una persona en Artistas pulsa 80s bajo "Año de formación"
- **THEN** desde dice 1980, hasta dice 1989, el atajo 80s queda marcado y el pie suma un criterio

#### Scenario: Década desde la URL
- **WHEN** una persona abre `/search/advanced?type=album&yearFrom=1990&yearTo=1999`
- **THEN** el atajo 90s de Año de lanzamiento se ve marcado

#### Scenario: Quitar la década
- **WHEN** una persona pulsa de nuevo el atajo 80s marcado
- **THEN** desde y hasta quedan vacíos y ningún atajo está marcado

#### Scenario: Rango que no es una década
- **WHEN** una persona escribe 1985 en desde y 1989 en hasta
- **THEN** ningún atajo se ve marcado

