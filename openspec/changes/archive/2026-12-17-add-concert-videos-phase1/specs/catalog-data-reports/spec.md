## MODIFIED Requirements

### Requirement: Tipos de reporte y sus datos

El sistema SHALL aceptar estos tipos de reporte, cada uno con los datos que exige, validados en el servidor y en la base:

- `wrong_data` y `missing_info`: una ficha (artista, álbum o canción), un campo de una lista cerrada propia de esa
  ficha y un detalle de hasta 1000 caracteres;
- `missing_release`: un artista, el título del disco, su tipo, un enlace de fuente y, opcionalmente, año y detalle;
- `missing_artist`: sin ficha, el nombre, un enlace de fuente y, opcionalmente, un detalle;
- `duplicate_or_misattributed`: una ficha y un detalle; el enlace de fuente es opcional;
- `photo_suggestion`: un artista, el enlace de un archivo de Wikimedia Commons, la confirmación de que lo muestra y,
  opcionalmente, un detalle;
- `watch_link_suggestion`: un disco que es video de concierto, el enlace de un proveedor permitido de `watch-links` y,
  opcionalmente, un detalle de hasta 1000 caracteres.

En `wrong_data` y `missing_info` el enlace de fuente SHALL ser opcional. Las listas de campos SHALL NOT incluir géneros.
Un enlace de fuente SHALL ser `http` o `https`; el servidor SHALL guardarlo sin visitarlo. Una sugerencia de foto SHALL
cumplir las reglas de `artist-photo-suggestions`, contar para el tope diario y no repetirse abierta para el mismo
artista y archivo. Una sugerencia de enlace SHALL cumplir las reglas de `watch-link-suggestions`, contar para el tope
diario y no repetirse abierta de la misma persona para el mismo enlace.

#### Scenario: Dato equivocado en un álbum

- **WHEN** Ana reporta `wrong_data` del campo "fecha" de un álbum con el detalle de la fecha correcta
- **THEN** se crea un reporte pendiente asociado a ese álbum

#### Scenario: Disco que falta sin fuente

- **WHEN** Ana envía `missing_release` sin enlace de fuente
- **THEN** la API responde `400` con `VALIDATION_ERROR` y no crea el reporte

#### Scenario: Género

- **WHEN** una petición envía el campo "género"
- **THEN** la API responde `400` con `VALIDATION_ERROR`

#### Scenario: Enlace con otro esquema

- **WHEN** una petición envía como fuente un enlace `javascript:` o `file:`
- **THEN** la API responde `400` con `VALIDATION_ERROR`

#### Scenario: Ficha inexistente

- **WHEN** una petición reporta un álbum que no existe
- **THEN** la API responde `404` y no crea el reporte

#### Scenario: La misma foto dos veces

- **WHEN** Ana vuelve a sugerir para el mismo artista un archivo que ya tiene en revisión
- **THEN** no se crea otro reporte y ve que ya está en revisión


#### Scenario: Sugerir un enlace de dónde verlo

- **WHEN** Ana sugiere la URL de un canal de YouTube para un video de concierto
- **THEN** se crea un reporte `watch_link_suggestion` pendiente asociado a ese disco
