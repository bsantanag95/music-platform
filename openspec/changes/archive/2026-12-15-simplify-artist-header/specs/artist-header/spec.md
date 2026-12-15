## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Ficha del artista

**Reason**: la ficha de tres líneas se reparte entre la línea sobre el nombre y la columna derecha.
**Migration**: ver «Datos sobre el nombre» y «Cifras y enlaces a un lado». Integrantes y premios siguen en sus pestañas.

## ADDED Requirements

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
