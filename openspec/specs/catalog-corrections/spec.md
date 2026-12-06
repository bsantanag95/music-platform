# catalog-corrections Specification

## Purpose
Las correcciones locales protegidas: un curador corrige en la base propia un dato de ficha de un artista, un disco o una canción con un enlace a la fuente, la sincronización con MusicBrainz y Wikimedia no lo pisa, y se avisa en público y en la consola de curación cuando la fuente cambia.
## Requirements
### Requirement: Corregir un dato del catálogo

Con `catalog.curate` SHALL poder corregirse, en una ficha que viene de MusicBrainz: del artista, el nombre, el país, el
lugar de inicio, el lugar de fin, la fecha de inicio y la fecha de fin; del disco, el título, el tipo y la fecha de
lanzamiento; de la canción, el título y la duración. Toda corrección SHALL exigir un enlace de fuente `http` o `https` y
MAY llevar una nota interna de hasta 500 caracteres. El nombre, el título y el tipo SHALL NOT quedar vacíos; los demás
datos MAY quedar vacíos. Una ficha sin identificador de MusicBrainz, un disco cargado a mano y "Various Artists" SHALL
NOT admitir correcciones (`409 CATALOG_CORRECTION_UNAVAILABLE`). Sin permiso la API SHALL responder `403`.

#### Scenario: Corregir el título de un disco

- **WHEN** quien cura corrige el título de un disco e indica la fuente
- **THEN** la ficha, la búsqueda y las listas muestran el título nuevo

#### Scenario: Sin fuente

- **WHEN** se intenta corregir un dato sin enlace de fuente o con un enlace que no es `http` ni `https`
- **THEN** la API responde `400` con `VALIDATION_ERROR` y el dato no cambia

#### Scenario: Valor sin cambios

- **WHEN** el valor enviado es igual al que ya tiene la ficha
- **THEN** la API responde `400` con `VALIDATION_ERROR`

#### Scenario: Quitar un dato erróneo

- **WHEN** quien cura deja vacía la fecha de fin de un artista que sigue activo, con su fuente
- **THEN** la ficha deja de mostrar fecha de fin

#### Scenario: Disco cargado a mano

- **WHEN** se intenta corregir un disco cargado a mano
- **THEN** la API responde `409` con `CATALOG_CORRECTION_UNAVAILABLE`

#### Scenario: Sin permiso

- **WHEN** una persona sin `catalog.curate` pide corregir un dato
- **THEN** la API responde `403` y el dato no cambia

### Requirement: La corrección no se pisa

Un dato corregido SHALL conservar su valor ante cualquier escritura de las sincronizaciones, ingestas, búsquedas y
actualizaciones forzadas. La protección SHALL regir en la base de datos para cualquier camino de escritura. El resto de
los datos de la ficha SHALL seguir actualizándose. Lo que se intentaba escribir sobre un dato corregido SHALL guardarse
como lo último que dice la fuente, con su fecha. SHALL haber a lo sumo una corrección vigente por ficha y dato.

#### Scenario: Sincronización de la discografía

- **WHEN** la discografía se vuelve a sincronizar y la fuente trae el título anterior de un disco corregido
- **THEN** el disco conserva el título corregido y queda guardado lo que dijo la fuente

#### Scenario: Renovación de la ficha

- **WHEN** la ficha de un artista con el país corregido se renueva a los 30 días
- **THEN** el país corregido se conserva y las demás fechas y enlaces se actualizan

#### Scenario: Canción en otra edición

- **WHEN** se ingiere una edición que contiene una canción con el título corregido
- **THEN** la canción conserva el título corregido

#### Scenario: Corregir de nuevo

- **WHEN** quien cura vuelve a corregir un dato ya corregido
- **THEN** rige el valor nuevo, la corrección anterior queda retirada en el historial y la referencia de la fuente se
  conserva

### Requirement: La corrección se ve en la ficha

La ficha de un artista, un disco o una canción con datos corregidos SHALL decir cuáles fueron corregidos por el equipo y
enlazar la fuente de cada uno, con su dominio visible. SHALL NOT mostrar quién lo corrigió, la nota interna ni el valor
anterior. Sin correcciones vigentes SHALL NOT mostrarse nada.

#### Scenario: Visitante sin sesión

- **WHEN** alguien sin sesión abre un disco con el título y la fecha corregidos
- **THEN** ve que el equipo corrigió título y fecha y puede abrir las fuentes

#### Scenario: Corrección retirada

- **WHEN** se quita la única corrección de una ficha
- **THEN** la línea desaparece

### Requirement: Revisar y quitar correcciones

`/curation` SHALL listar las correcciones vigentes, primero aquellas en las que la fuente cambió o ya coincide, con el
valor corregido, el que reemplazó, lo último visto en la fuente con su fecha y el enlace de respaldo. Ninguna corrección
SHALL quitarse ni cambiar sola. Quien cura SHALL poder quitarla, lo que restaura el último valor conocido de la fuente, o
mantenerla, lo que toma lo visto como nueva referencia.

#### Scenario: La fuente ya coincide

- **WHEN** MusicBrainz pasa a decir lo mismo que la corrección y la ficha se sincroniza
- **THEN** la corrección sigue vigente y aparece primero en curación como coincidente

#### Scenario: La fuente dice otra cosa

- **WHEN** la fuente pasa a decir un tercer valor
- **THEN** la ficha conserva la corrección y curación muestra el valor nuevo de la fuente

#### Scenario: Quitar

- **WHEN** quien cura quita una corrección
- **THEN** la ficha muestra el último valor visto en la fuente y vuelve a actualizarse con ella

#### Scenario: Mantener

- **WHEN** quien cura mantiene una corrección cuya fuente cambió
- **THEN** sale de las que requieren atención hasta que la fuente vuelva a cambiar

### Requirement: Entradas para corregir

Quien tiene `catalog.curate` SHALL poder llegar a las correcciones de una ficha desde la propia ficha y desde un reporte
"Dato equivocado" o "Dato que falta" sobre un dato corregible. La pantalla SHALL recordar que conviene corregir primero en
la fuente y SHALL ofrecer actualizar desde ella. Las personas sin el permiso SHALL NOT ver esas entradas.

#### Scenario: Desde un reporte

- **WHEN** quien cura abre un reporte sobre las fechas de un artista y elige corregir aquí
- **THEN** llega a los datos de ese artista con el reporte asociado

#### Scenario: Ficha sin permiso

- **WHEN** una persona sin permiso abre la ficha de un disco
- **THEN** no ve el acceso para corregir

