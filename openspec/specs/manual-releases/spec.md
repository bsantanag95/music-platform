# manual-releases Specification

## Purpose
Los discos que el equipo del catálogo carga a mano cuando MusicBrainz no los tiene: alta con lista de canciones y fuente, comportamiento igual al de cualquier disco, procedencia visible, edición, y borrado u ocultamiento sin perder lo que las personas hicieron con ellos.
## Requirements
### Requirement: Agregar un disco a mano

Con `catalog.curate` SHALL poder agregarse un disco a un artista del catálogo con identificador de MusicBrainz, con:
título (hasta 200 caracteres), tipo, fecha opcional (un año o un día completo), enlace de fuente `http` o `https`
obligatorio y una lista de 1 a 100 canciones, cada una con título y duración opcional. SHALL crearse completo o no
crearse. El servidor SHALL NOT visitar el enlace. Sin permiso la API SHALL responder `403`.

#### Scenario: Alta desde un reporte

- **WHEN** quien cura abre "Agregar disco a mano" en un reporte "Falta un disco"
- **THEN** el formulario trae el artista, el título, el tipo, el año y la fuente del reporte

#### Scenario: Sin canciones o sin fuente

- **WHEN** se envía un disco sin canciones o sin enlace de fuente
- **THEN** la API responde `400` con `VALIDATION_ERROR` y no se crea nada

#### Scenario: Pegar la lista

- **WHEN** quien cura pega "Intro 1:05" y "Canción dos" en líneas separadas
- **THEN** el formulario muestra dos canciones, la primera con 65 segundos y la segunda sin duración

#### Scenario: Título que ya existe

- **WHEN** el artista ya tiene un disco del mismo tipo con el mismo título normalizado
- **THEN** la API responde sin crear nada e indica cuál, y solo lo crea si quien cura confirma que es otro disco

#### Scenario: Sin permiso

- **WHEN** una persona sin `catalog.curate` llama a la API de alta
- **THEN** responde `403` y no se crea nada

### Requirement: Un disco manual funciona como los demás

Un disco manual SHALL aparecer en la sección de la discografía que corresponde a su tipo, en la búsqueda local, con su
página de álbum y las de sus canciones, y SHALL admitir valoraciones, reseñas, comentarios, favoritos, diario, listas,
pendientes y colección. Sin carátula SHALL mostrarse la ficha tipográfica. La aplicación SHALL NOT consultar
MusicBrainz ni Cover Art Archive por él.

#### Scenario: Visitar el disco

- **WHEN** alguien abre la página de un disco manual
- **THEN** ve título, artista, fecha y lista de canciones, sin solicitudes a la fuente

#### Scenario: Valorar una canción

- **WHEN** Ana valora una canción de un disco manual
- **THEN** la valoración se guarda y se ve en la lista del disco y en la página de la canción

#### Scenario: Reportar

- **WHEN** alguien con sesión usa "Reportar un dato" en un disco manual
- **THEN** el reporte llega a la cola como cualquier otro

### Requirement: Las sincronizaciones no tocan un disco manual

La sincronización de la discografía, la actualización forzada de un artista y los procesos del catálogo SHALL NOT
modificar, ocultar ni borrar un disco manual.

#### Scenario: Resincronizar al artista

- **WHEN** se actualiza desde la fuente un artista con un disco manual
- **THEN** el disco sigue en su discografía sin cambios

#### Scenario: Actualizar el disco

- **WHEN** quien cura intenta actualizar desde la fuente un disco manual
- **THEN** la API responde `409 CATALOG_REFRESH_UNAVAILABLE`

### Requirement: Procedencia visible

La página de un disco manual SHALL indicar que lo agregó el equipo del catálogo y enlazar la fuente mostrando su
dominio, con `rel="noopener noreferrer nofollow"`, sin nombrar a la persona.

#### Scenario: Página del disco

- **WHEN** una persona sin sesión abre un disco manual
- **THEN** ve la procedencia y el dominio de la fuente

#### Scenario: Disco de MusicBrainz

- **WHEN** abre un disco que viene de MusicBrainz
- **THEN** no ve esa línea

### Requirement: Editar un disco manual

Con `catalog.curate` SHALL poder editarse todo lo cargado. Las canciones que conservan su título normalizado SHALL
conservar su ficha y su contenido. Una canción quitada SHALL salir de la lista; su ficha SHALL conservarse si tiene
contenido de personas. Un disco que no es manual SHALL NOT poder editarse (`409`).

#### Scenario: Reordenar y agregar

- **WHEN** se cambia el orden y se agrega una canción a un disco con canciones valoradas
- **THEN** las valoraciones siguen en sus canciones

#### Scenario: Quitar una canción valorada

- **WHEN** se quita de la lista una canción que Ana valoró
- **THEN** deja de figurar en el disco y la valoración de Ana sigue en la ficha de la canción

#### Scenario: Editar un disco de MusicBrainz

- **WHEN** se intenta editar un disco que viene de MusicBrainz
- **THEN** la API responde `409` y no cambia nada

### Requirement: Borrar u ocultar un disco manual

Un disco manual sin contenido de personas SHALL poder borrarse, tras confirmarlo. Con contenido SHALL NOT borrarse
(`409`) y SHALL poder ocultarse de la discografía y de la búsqueda, y volver a mostrarse.

#### Scenario: Borrar un alta equivocada

- **WHEN** quien cura borra un disco manual que nadie usó
- **THEN** desaparecen el disco, su lista y sus canciones

#### Scenario: Disco con valoraciones

- **WHEN** se intenta borrar un disco manual que alguien valoró
- **THEN** la API responde `409` y se ofrece ocultarlo

#### Scenario: Registro

- **WHEN** quien cura agrega, edita, oculta o borra un disco manual
- **THEN** queda una acción registrada con quién, cuándo y qué

