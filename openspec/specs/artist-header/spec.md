# artist-header Specification

## Purpose
Presentar en la portada del artista el fondo de carátulas, el retrato con su crédito, la identidad y la ficha, omitiendo sin huecos cada dato que falte.
## Requirements
### Requirement: Foto con crédito

La cabecera SHALL mostrar la foto del artista como retrato **circular** junto al nombre, de 148 px en escritorio y 96 px en
móvil. El crédito que exige la licencia (autor y licencia, enlazados a la página del archivo en Commons y al texto de la licencia)
SHALL mostrarse en la portada, en la esquina inferior derecha. Sin foto, el retrato SHALL ser la carátula del disco mejor valorado
de la discografía principal o, si no lo hay, la del disco principal más antiguo con año y carátula (sin ninguno con año, el primero de la discografía), en formato cuadrado y enlazada a ese
disco, sin crédito. Si la discografía principal no tiene ninguna carátula, el retrato SHALL aplicar la misma regla (mejor valorado o
más antiguo) a la primera de estas secciones que tenga alguna: Sencillos, En vivo, Recopilatorios y Otros; Apariciones SHALL NOT
usarse, porque ahí el artista es invitado. Sin foto ni carátulas en ninguna de ellas, el retrato SHALL mostrar las iniciales del nombre.

#### Scenario: Foto con licencia CC BY-SA

- **WHEN** el artista tiene una foto de Carolina Gatica con licencia CC BY-SA 4.0
- **THEN** la cabecera muestra la foto en un círculo y en la portada "Foto: Carolina Gatica · CC BY-SA 4.0", con ambos enlaces

#### Scenario: Sin foto

- **WHEN** el artista no tiene foto y su disco mejor valorado tiene carátula
- **THEN** el retrato es esa carátula en cuadrado, enlazada al disco, y no hay crédito de foto

#### Scenario: Sin foto y solo un sencillo

- **WHEN** el artista no tiene foto, no tiene discos principales con carátula y su único sencillo tiene carátula
- **THEN** el retrato es la carátula del sencillo en cuadrado, enlazada a él, y no hay crédito de foto

#### Scenario: Solo apariciones

- **WHEN** el artista no tiene foto y la única carátula que existe es la de un disco de otro artista donde es invitado
- **THEN** el retrato muestra sus iniciales

#### Scenario: Sin foto ni carátulas

- **WHEN** el artista no tiene foto ni ningún disco propio con carátula
- **THEN** el retrato muestra sus iniciales y no hay crédito de foto

### Requirement: Identidad del artista

La cabecera SHALL mostrar el nombre del artista como título principal y, debajo, la descripción corta de Wikidata en el idioma de
la interfaz y los géneros. Sin descripción en ese idioma, la línea SHALL omitirse. El tipo de artista traducido SHALL mostrarse
en la línea sobre el nombre. La cabecera SHALL NOT mostrar la desambiguación de MusicBrainz ni el nombre legal.

#### Scenario: Descripción traducida

- **WHEN** una persona abre Pink Floyd en español
- **THEN** ve "Pink Floyd", "banda de rock británica" y, sobre el nombre, una línea que empieza con "Banda"

#### Scenario: Sin descripción

- **WHEN** el artista no tiene descripción en el idioma de la interfaz
- **THEN** la cabecera muestra el nombre y los géneros, sin una línea vacía

### Requirement: Portada de carátulas

La cabecera SHALL ocupar todo el ancho de la ventana con un fondo hecho de las carátulas de la discografía principal del artista
(miniaturas de 250 px, nunca la resolución completa), en el orden de la discografía y sin repetir disco salvo para llenar el muro:

- Con **8 o más** carátulas, un muro de carátulas atenuado.
- Con **1 a 7**, el color desenfocado de la carátula del último trabajo de fondo y hasta 5 fundas en abanico a un lado, de la más
  reciente (al frente) a la más antigua; con una sola, un disco asoma de la funda. La carátula que ya se usa como retrato SHALL NOT
  repetirse en el abanico; si no queda otra, se dibuja el disco solo.
- **Sin carátulas**, un fondo de tinta con un disco dibujado.

Cuando a la discografía principal le faltan carátulas por resolver para llenar la portada (menos de 8 resueltas, o menos que sus
discos si tiene menos de 8), la página SHALL resolver al cargar hasta 12 de las que faltan, de la más reciente a la más antigua, con
un tiempo de espera acotado; las que no lleguen a tiempo SHALL terminar de resolverse después de responder. El fondo SHALL ser
decorativo (oculto para lectores de pantalla) y el texto de la cabecera SHALL leerse con contraste suficiente sobre él. La página
SHALL NOT desbordar en horizontal en ningún caso.

#### Scenario: Muchas carátulas

- **WHEN** una persona abre Iron Maiden, con 17 álbumes con carátula
- **THEN** la cabecera muestra un muro de carátulas de Iron Maiden detrás del nombre

#### Scenario: Dos carátulas

- **WHEN** un artista con foto tiene dos discos con carátula
- **THEN** el fondo toma el color del más reciente y las dos fundas aparecen en abanico, con el más reciente al frente, sin
  celdas vacías ni repetidas

#### Scenario: Una carátula

- **WHEN** un artista con foto tiene un solo disco con carátula
- **THEN** la funda aparece con el disco asomando

#### Scenario: Sin carátulas

- **WHEN** un artista no tiene ningún disco con carátula
- **THEN** la cabecera muestra el disco dibujado sobre tinta

#### Scenario: Teléfono

- **WHEN** una persona abre un artista con dos carátulas en 390 px
- **THEN** el abanico queda junto al retrato, sin tapar el nombre ni la ficha, y la página no desborda

#### Scenario: Retrato sin nota suficiente

- **WHEN** un artista sin foto tiene en Principal discos de 1977, 1982 y 2001 con carátula y ninguno con 5 valoraciones
- **THEN** el retrato es la carátula del disco de 1977, no la del más reciente

#### Scenario: Retrato con carátula

- **WHEN** un artista sin foto tiene un solo disco con carátula
- **THEN** el retrato es esa carátula y el fondo toma su color con el disco dibujado, sin repetir la funda

#### Scenario: Carátulas sin resolver

- **WHEN** una persona abre por primera vez un artista con 20 discos en Principal y una sola carátula resuelta
- **THEN** la página resuelve las carátulas que faltan de sus discos más recientes antes de responder, dentro del tiempo acotado, y
  la portada muestra el muro si llegan a 8

### Requirement: Datos sobre el nombre

La cabecera SHALL mostrar en una línea sobre el nombre, separados por `·`, el tipo de artista («Banda», «Solista»…) y los
datos de identidad que existan. El nombre SHALL seguir primero en el orden del documento. Cada dato SHALL conservar su rótulo
para lectores de pantalla; **Primer disco** y **Fallecimiento** SHALL mostrarlo además a la vista.

- Grupos: **Origen** (lugar de formación, traducido y con país) y **Actividad**: «1981 – hoy» si está activo,
  «1965 – 2014 · Separada» si terminó y «desde 2003» si no se sabe.
- Personas: **Nacimiento** (fecha con su precisión y lugar), **Fallecimiento** si terminó y **Primer disco** con el año del
  primer lanzamiento de su discografía propia.

La cabecera SHALL NOT listar integrantes, bandas ni premios: tienen su pestaña.

#### Scenario: Grupo activo

- **WHEN** una persona abre Mötley Crüe en español
- **THEN** sobre el nombre ve "Banda · Los Ángeles, Estados Unidos · 1981 – hoy", sin nombres de integrantes

#### Scenario: Grupo separado

- **WHEN** una persona abre Pink Floyd en español
- **THEN** la línea muestra "Londres, Reino Unido" y "1965 – 2014 · Separada"

#### Scenario: Solista

- **WHEN** una persona abre a Mon Laferte en español
- **THEN** ve su nacimiento "2 de mayo de 1983 · Viña del Mar, Chile" y, a la vista, «Primer disco» con su año

### Requirement: Cifras y enlaces a un lado

En pantallas anchas la cabecera SHALL mostrar a la derecha, y en las angostas debajo de la identidad: sin sesión, «Seguir a
{artista}»; las cifras de la comunidad; y los enlaces. Los enlaces (sitio oficial, Bandcamp, Wikipedia y streaming, en ese
orden) SHALL ser iconos con nombre accesible y `title`, abrir en una pestaña nueva y SHALL NOT usar el color de acento. Grupos
y personas SHALL tener además el texto "Conciertos en setlist.fm ↗": la página guardada o, si no, la búsqueda por nombre.

#### Scenario: Enlaces en orden fijo

- **WHEN** un artista tiene Spotify, sitio oficial y artículo de Wikipedia
- **THEN** se ven tres iconos llamados "Sitio oficial", "Wikipedia" y "Spotify", en ese orden

#### Scenario: En vivo sin página guardada

- **WHEN** un solista no tiene enlace de setlist.fm guardado
- **THEN** "Conciertos en setlist.fm" enlaza a la búsqueda de su nombre

#### Scenario: Artista de tipo varios

- **WHEN** una persona abre "Various Artists"
- **THEN** no hay enlace a setlist.fm

### Requirement: Menú de acciones del artista

Con sesión, la cabecera SHALL ofrecer junto a «VS» y Compartir un botón «Más acciones» que despliega: «Corregir datos» (solo
quien cura y si la ficha admite correcciones), «Sugerir una foto» o «Volver a la foto automática» cuando corresponde y
«Reportar un dato». Se SHALL cerrar con Escape, con un clic fuera y al elegir una entrada. Sin sesión SHALL NOT mostrarse. La
nota pública de datos corregidos SHALL mostrarse visible al pie del contenido, no dentro del menú.

#### Scenario: Usuario sin permisos de curaduría

- **WHEN** Ana, con sesión, abre el menú en un artista con foto automática
- **THEN** ve "Reportar un dato" y no ve "Corregir datos"

#### Scenario: Visitante anónimo

- **WHEN** una persona sin sesión abre un artista
- **THEN** no ve el botón "Más acciones"

#### Scenario: Reportar desde el menú

- **WHEN** Ana elige "Reportar un dato"
- **THEN** el menú se cierra y se abre el diálogo de reporte

