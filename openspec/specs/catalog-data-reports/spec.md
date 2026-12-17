# catalog-data-reports Specification

## Purpose
Los reportes de datos del catálogo que envían las personas: qué se puede reportar (dato equivocado o que falta, disco o artista que falta, duplicado o mal atribuido), desde dónde, quién puede, sus límites y qué pasa con esos datos al descargar o eliminar la cuenta. Los géneros quedan fuera: se corrigen con sus votos.
## Requirements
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

### Requirement: Quién puede reportar

Crear un reporte con `POST /api/catalog-reports` SHALL exigir sesión (`401 AUTH_REQUIRED`), email verificado
(`409 EMAIL_NOT_VERIFIED`) y no tener una suspensión social vigente (`403 SOCIAL_SUSPENSION_ACTIVE`). Una
persona SHALL poder crear como máximo 10 reportes en 24 horas (`429 CATALOG_REPORT_LIMIT`).

#### Scenario: Sin sesión

- **WHEN** una petición sin sesión intenta reportar
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Email sin verificar

- **WHEN** una persona con email sin verificar envía un reporte
- **THEN** la API responde `409` y el formulario explica que primero debe confirmar su email

#### Scenario: Tope diario

- **WHEN** una persona con 10 reportes en las últimas 24 horas envía otro
- **THEN** la API responde `429` con código `CATALOG_REPORT_LIMIT`

### Requirement: Sin reportes abiertos repetidos

El sistema SHALL NOT crear dos reportes abiertos de la misma persona con el mismo tipo, ficha, campo y nombre propuesto
normalizado, tampoco con envíos simultáneos. Un envío repetido SHALL responder `200` sin crear nada y la interfaz SHALL
decir que ese reporte ya está en revisión.

#### Scenario: Envío repetido

- **WHEN** Ana vuelve a reportar el mismo disco faltante del mismo artista con otra capitalización
- **THEN** no se crea otro reporte y ve que ya está en revisión

#### Scenario: Tras el cierre

- **WHEN** el reporte anterior ya está cerrado y Ana vuelve a reportar lo mismo
- **THEN** se crea un reporte nuevo

### Requirement: Entradas para reportar

Las páginas de artista, álbum y canción SHALL ofrecer "Reportar un dato" a quien tiene sesión, y la discografía del
artista SHALL ofrecer "Falta un disco". El formulario SHALL abrirse en un diálogo accesible, usable en móvil, que
muestra solo los campos de la ficha y del tipo elegidos y conserva lo escrito si el envío falla. Tras enviar SHALL
confirmar que se avisará cuando se revise, sin prometer plazo ni resultado.

#### Scenario: Desde un álbum

- **WHEN** Ana abre "Reportar un dato" en un álbum
- **THEN** puede elegir entre dato equivocado, dato que falta y duplicado o mal atribuido, con los campos de un álbum

#### Scenario: Error al enviar

- **WHEN** el envío falla
- **THEN** el diálogo sigue abierto con lo escrito y muestra un mensaje según el código de error

#### Scenario: Visitante sin sesión

- **WHEN** alguien sin sesión visita la página de un álbum
- **THEN** no ve la acción de reportar

### Requirement: Artista que falta

La búsqueda SHALL ofrecer "¿No encuentras un artista?" a quien tiene sesión. El formulario SHALL explicar primero que
el catálogo viene de MusicBrainz, que cualquiera puede dar de alta un artista allí, con un enlace a su formulario, y
que una vez dado de alta se encuentra buscándolo; el reporte SHALL seguir disponible debajo. El servidor SHALL NOT
enviar datos a MusicBrainz.

#### Scenario: Sin resultados

- **WHEN** una búsqueda de artistas no encuentra a una banda
- **THEN** Ana puede abrir el formulario con el nombre buscado ya escrito y ve primero cómo darla de alta en MusicBrainz

### Requirement: Datos propios del reporte

Los reportes de una persona SHALL incluirse en su descarga de datos, con su estado y la nota recibida, y SHALL borrarse
al eliminarse su cuenta. Ningún reporte SHALL ser visible para otras personas, salvo para quien tiene `catalog.curate`.

#### Scenario: Descargar datos

- **WHEN** Ana descarga sus datos
- **THEN** el archivo incluye sus reportes y ninguno de otra persona

#### Scenario: Cuenta eliminada

- **WHEN** se elimina la cuenta de Ana
- **THEN** sus reportes dejan de existir

