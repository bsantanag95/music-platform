# watch-link-suggestions Specification

## Purpose
Define cómo una persona sugiere un enlace oficial de dónde ver un video de concierto y cómo lo publica o rechaza quien
cura el catálogo. Nada se muestra sin revisión, y el enlace publicado no guarda quién lo sugirió. Los proveedores
aceptados son los de `watch-links`, y el envío sigue las reglas de `catalog-data-reports`.
## Requirements
### Requirement: Sugerir un enlace de dónde verlo

Una persona que puede reportar datos SHALL poder sugerir un enlace desde el bloque "Dónde verlo" de un video de
concierto, con o sin enlaces previos, pegando la URL y, opcionalmente, un detalle. El diálogo SHALL explicar que solo se
aceptan fuentes oficiales y legales y que la sugerencia se revisa antes de publicarse, sin prometer plazo ni resultado.
El servidor SHALL validar el proveedor por el dominio con las reglas de `watch-links` (`400
WATCH_LINK_PROVIDER_NOT_ALLOWED`), SHALL exigir que el disco sea un video de concierto (`409 WATCH_LINK_NOT_VIDEO`),
SHALL rechazar una URL ya publicada y visible en el disco (`409 WATCH_LINK_DUPLICATE`) y SHALL NOT visitar la URL. La
sugerencia SHALL cumplir lo de "Quién puede reportar" (sesión, email verificado, sin suspensión social, tope diario) y
SHALL NOT mostrarse a nadie fuera de quien tiene `catalog.curate`. Quien no tiene sesión SHALL NOT ver el botón.

#### Scenario: Sugerir desde un video sin enlaces

- **WHEN** Ana abre un video sin enlaces y sugiere la URL del canal oficial de la banda en YouTube
- **THEN** se crea una sugerencia pendiente, ve que quedó en revisión y el bloque sigue sin mostrar el enlace

#### Scenario: Dominio no permitido

- **WHEN** Ana sugiere una URL de un sitio de descargas
- **THEN** la API responde `400 WATCH_LINK_PROVIDER_NOT_ALLOWED` y no crea nada

#### Scenario: Enlace ya publicado

- **WHEN** Ana sugiere una URL que el disco ya muestra
- **THEN** la API responde `409 WATCH_LINK_DUPLICATE`

#### Scenario: Disco que no es video

- **WHEN** una petición sugiere un enlace para un álbum de estudio
- **THEN** la API responde `409 WATCH_LINK_NOT_VIDEO`

#### Scenario: Repetir una sugerencia abierta

- **WHEN** Ana vuelve a sugerir la misma URL (con otra capitalización del dominio) mientras la anterior sigue abierta
- **THEN** no se crea otra y ve que ya está en revisión

### Requirement: Revisión de sugerencias de enlace

Quien tiene `catalog.curate` SHALL ver las sugerencias en la cola de `/curation`, con el disco, la URL con su dominio
visible y el proveedor derivado, y SHALL poder publicarlas o rechazarlas. Publicar SHALL exigir elegir el tipo de oferta
(con el del proveedor por defecto), crear el enlace de `watch-links` con origen comunidad, cerrar el reporte como
resuelto con el código `link_published` y registrar la acción de curación. Rechazar SHALL usar un código de rechazo
(`no_evidence`, `not_supported` o `not_an_official_source`) con nota opcional. Si la URL ya está publicada al revisar,
el reporte SHALL cerrarse como resuelto con `already_available` sin crear un duplicado. La persona SHALL recibir el aviso
de resolución que ya reciben los reportes de datos, sin que se muestre el enlace de quien curó. El enlace publicado SHALL
NOT guardar quién lo sugirió.

#### Scenario: Publicar

- **WHEN** quien cura publica la sugerencia de Ana como "Gratis"
- **THEN** el enlace aparece en el bloque, el reporte queda resuelto y Ana recibe el aviso

#### Scenario: Rechazar

- **WHEN** quien cura rechaza la sugerencia con `not_an_official_source`
- **THEN** no se publica nada y Ana recibe el aviso de rechazo con ese motivo

#### Scenario: Ya publicado por otro camino

- **WHEN** MusicBrainz trajo la misma URL entre el envío y la revisión
- **THEN** la sugerencia se cierra como `already_available` y no hay duplicado

#### Scenario: Persona sin permiso

- **WHEN** un usuario sin `catalog.curate` intenta publicar una sugerencia
- **THEN** la API responde `403` y no cambia nada

