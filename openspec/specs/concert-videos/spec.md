# concert-videos Specification

## Purpose
Define qué disco es un video de concierto y cómo se sabe: por los formatos de sus ediciones y por una búsqueda en segundo
plano de los videos de cada artista en MusicBrainz. Un video es un disco más del catálogo: se valora, comenta y lista
igual, sin entidad propia. Dónde verlo lo cubre `watch-links`.
## Requirements
### Requirement: Disco de video

Un disco SHALL tener una marca de video con tres estados: video, no video y desconocido. Un disco SHALL ser video cuando
alguna de sus ediciones oficiales, o su edición representativa, incluye al menos un medio de video (DVD-Video, Blu-ray,
VHS, VCD, LaserDisc, HD-DVD y los demás formatos de video de MusicBrainz). Un disco cuyas ediciones están sincronizadas y
ninguna incluye video SHALL ser no video. Un disco sin ediciones sincronizadas y sin otra evidencia SHALL quedar
desconocido, y lo desconocido SHALL NOT mostrarse como "no es video". Un **video de concierto** SHALL ser un disco de
video que la discografía clasifica en la sección En vivo. Un disco con ediciones de audio y de video SHALL ser video.

#### Scenario: DVD de concierto

- **WHEN** se sincronizan las ediciones de un disco en vivo con una edición oficial en DVD-Video
- **THEN** el disco queda marcado como video

#### Scenario: Álbum en vivo solo en CD

- **WHEN** se sincronizan las ediciones de un disco en vivo y todas son CD o vinilo
- **THEN** el disco queda marcado como no video

#### Scenario: Edición de lujo con DVD

- **WHEN** un álbum en vivo tiene ediciones en CD y una edición oficial CD + DVD-Video
- **THEN** el disco queda marcado como video

#### Scenario: Disco nunca abierto

- **WHEN** un disco no tiene ediciones sincronizadas ni aparece en la búsqueda de videos del artista
- **THEN** su marca queda desconocida y no se muestra ninguna marca

#### Scenario: Bootleg en video

- **WHEN** la única edición en DVD de un disco es un bootleg y no es la representativa
- **THEN** esa edición no hace del disco un video

### Requirement: Videos de la discografía de un artista

Al servir la discografía de un artista cuya búsqueda de videos no se hizo o tiene más de 30 días, el sistema SHALL
programar en segundo plano una búsqueda en MusicBrainz de las ediciones de video del artista y SHALL marcar como video
los discos del artista ya presentes en la base a los que pertenecen esas ediciones. Esa búsqueda SHALL NOT ingerir
discos nuevos y SHALL NOT marcar ningún disco como no video. SHALL pasar por el cliente único de MusicBrainz y por la
cola con descarte bajo carga; si se descarta, SHALL reintentarse en una visita posterior. SHALL leer como máximo 500
ediciones por artista.

#### Scenario: Primera visita

- **WHEN** una persona abre la discografía de un artista cuya búsqueda de videos nunca se hizo
- **THEN** la página responde sin esperarla, la búsqueda se programa y en la siguiente visita los videos llevan su marca

#### Scenario: Búsqueda vigente

- **WHEN** la búsqueda de videos del artista se hizo hace 10 días
- **THEN** abrir la discografía no pide nada a MusicBrainz por videos

#### Scenario: Cola saturada

- **WHEN** la cola de MusicBrainz está saturada al abrir la discografía
- **THEN** la búsqueda se descarta, la vigencia no cambia y la página se sirve igual

#### Scenario: Edición de un disco que no está en la base

- **WHEN** la búsqueda trae una edición de video de un disco que no está en la base
- **THEN** no se crea ningún disco

### Requirement: Lo social de un video es lo de un disco

Un video de concierto SHALL valorarse, comentarse, agregarse a listas, marcarse como Pendiente y registrarse en el diario
exactamente como cualquier disco, con las mismas reglas y los mismos conteos, sin entidad ni tablas sociales propias.

#### Scenario: Pendiente de un video

- **WHEN** un usuario marca como Pendiente un video de concierto
- **THEN** aparece en su lista de Pendientes como cualquier disco

