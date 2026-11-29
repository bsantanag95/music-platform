## MODIFIED Requirements

### Requirement: Barra de criterios con el formulario recogido

Con una búsqueda en curso, `/search/advanced` SHALL mostrar sobre los resultados una pastilla por criterio activo (un
rango es una pastilla; cada país y cada tipo de lanzamiento, una) y **Quitar todo**, que lleva a la pestaña sin campos.
Cada pastilla SHALL ser un enlace a la misma búsqueda sin ese criterio (quitar un texto quita también su coincidencia
exacta); quitar el último criterio SHALL llevar a la pestaña sin campos. Desde `lg`, los filtros SHALL verse siempre
abiertos en su columna y SHALL NOT recogerse. Por debajo de `lg`, la barra SHALL llevar además un botón **Editar búsqueda**
que abre los filtros con los valores de la URL, y una búsqueda nueva SHALL volver a recogerlos. Sin búsqueda, los filtros
SHALL verse abiertos y sin barra.

#### Scenario: Buscar en escritorio
- **WHEN** una persona en 1440 px busca grupos de Chile con inicio entre 1980 y 1989
- **THEN** ve la columna de filtros abierta, con Tipo de artista, Origen y Época desplegados, y a su derecha las pastillas "Grupo",
  "Chile" e "Inicio 1980–1989", **Quitar todo** y los resultados

#### Scenario: Buscar recoge el formulario
- **WHEN** una persona en 390 px hace la misma búsqueda
- **THEN** ve el campo Nombre, la barra con las pastillas y **Editar búsqueda**, y los resultados debajo, sin los filtros

#### Scenario: Quitar un criterio
- **WHEN** una persona pulsa la pastilla "Chile" en esa búsqueda
- **THEN** la página navega a la misma búsqueda sin `country=CL`

#### Scenario: Quitar todo
- **WHEN** una persona pulsa **Quitar todo**
- **THEN** la página navega a la pestaña Artistas sin campos

#### Scenario: Editar
- **WHEN** una persona en 390 px pulsa **Editar búsqueda**
- **THEN** los filtros se abren con los campos de la búsqueda en curso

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
SHALL quedar visible al final de la columna de filtros aunque sus secciones se desplacen. En pantallas angostas SHALL
quedar fijo al pie de la pantalla mientras los filtros están visibles.

#### Scenario: Contar criterios
- **WHEN** una persona en Artistas elige Grupo, agrega Chile y escribe 1980 en "desde"
- **THEN** el pie dice "3 criterios"

#### Scenario: Contar el campo principal
- **WHEN** una persona escribe un nombre en el campo principal
- **THEN** la cifra del pie suma ese criterio

#### Scenario: Sin criterios
- **WHEN** una persona abre una pestaña con el formulario vacío
- **THEN** el pie muestra solo **Aplicar**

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
