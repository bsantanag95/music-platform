# manual-release-linking Specification

## Purpose
La vinculación de un disco cargado a mano con su ficha de MusicBrainz cuando aparece allí: posibles coincidencias, vista previa y confirmación de quien cura, conservando la ficha manual y el contenido de las personas.
## Requirements
### Requirement: Posibles coincidencias

La cola de curación SHALL listar los discos manuales para los que existe otra ficha del mismo artista principal con el
mismo título normalizado. Quien cura SHALL poder marcar "No es el mismo", y esa pareja SHALL NOT volver a mostrarse.

#### Scenario: MusicBrainz agrega el disco

- **WHEN** la discografía del artista se sincroniza y trae un disco con el título de uno manual
- **THEN** la cola muestra la coincidencia

#### Scenario: Descartar

- **WHEN** quien cura marca "No es el mismo"
- **THEN** la coincidencia desaparece y no vuelve tras otra sincronización

### Requirement: Vista previa de la vinculación

Antes de vincular, con una coincidencia o un enlace o identificador de release-group de MusicBrainz, SHALL mostrarse
qué disco es en la fuente, qué canciones se emparejan, cuáles quedan sin pareja y los conflictos. La vista previa SHALL
NOT escribir nada. Si ningún artista acreditado en la fuente es el del disco, SHALL NOT poder vincularse.

#### Scenario: Canción sin pareja

- **WHEN** el disco manual tiene una canción que la fuente no lista
- **THEN** la vista previa la señala y explica que saldrá del disco conservando su ficha

#### Scenario: Otro artista

- **WHEN** se pega el enlace de un disco homónimo de otro artista
- **THEN** la API responde `409` y no se puede confirmar

#### Scenario: Enlace que no es de un release-group

- **WHEN** se pega un enlace que no es de un release-group de MusicBrainz
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Vincular conserva la ficha y lo de las personas

Al confirmar, el disco manual SHALL conservar su identificador y su dirección, tomar el identificador de MusicBrainz,
dejar de ser manual y actualizarse desde la fuente. Las canciones emparejadas SHALL conservar su ficha y su contenido.
Si ya existía otra ficha con ese identificador sin contenido de personas, SHALL borrarse; si tiene contenido, SHALL
responderse `409` sin cambiar nada.

#### Scenario: Vincular un disco valorado

- **WHEN** se vincula un disco manual que Ana valoró, con canciones también valoradas
- **THEN** la página es la misma, las valoraciones siguen en el disco y sus canciones, y la lista viene de la fuente

#### Scenario: Ficha duplicada vacía

- **WHEN** la búsqueda ya había creado una ficha vacía de ese disco
- **THEN** tras vincular queda una sola ficha, la manual

#### Scenario: Ficha duplicada con contenido

- **WHEN** alguien ya valoró la otra ficha
- **THEN** la API responde `409` y las dos fichas quedan como estaban

#### Scenario: La actualización falla

- **WHEN** MusicBrainz deja de responder después de vincular
- **THEN** el disco sigue mostrando su lista y la actualización se puede repetir sin duplicar canciones

#### Scenario: Canción que ya existe en el catálogo

- **WHEN** una canción de la fuente ya existe como otra grabación
- **THEN** el disco pasa a listar esa grabación y la manual conserva sus valoraciones en su propia ficha

