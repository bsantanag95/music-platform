# artist-photo-suggestions Specification

## Purpose
Quien conoce a un artista puede proponer su foto pegando el enlace de un archivo libre de Wikimedia Commons, sin subir
nada. Quien cura el catálogo la revisa y la publica, y puede volver a la foto automática de Wikidata (ADR 0070).
## Requirements
### Requirement: Sugerir una foto con un enlace de Commons

Una persona que puede reportar datos SHALL poder sugerir la foto de un artista del catálogo con identificador de
MusicBrainz, distinto de "Various Artists", pegando el enlace de un archivo de Wikimedia Commons (su página o el archivo
mismo) y confirmando que la foto muestra a ese artista. El sistema SHALL NOT aceptar otros sitios ni archivos locales de
una Wikipedia, y SHALL NOT visitar la dirección pegada: SHALL consultar a Commons por el nombre del archivo. La página
de un artista sin foto SHALL ofrecer "Sugerir una foto" a quien tiene sesión, y en un artista con foto SHALL llegarse
desde "Reportar un dato".

#### Scenario: Artista sin foto

- **WHEN** Ana pega en un artista sin foto el enlace de una página de archivo de Commons con licencia CC BY-SA
- **THEN** se crea una sugerencia pendiente y la ficha sigue sin foto

#### Scenario: Otro sitio

- **WHEN** Ana pega el enlace de una imagen de un diario o de un archivo local de la Wikipedia en inglés
- **THEN** la API responde `400`, no crea nada y el servidor no hace ninguna petición a esa dirección

#### Scenario: Sin confirmar

- **WHEN** se envía la sugerencia sin confirmar que la foto muestra a ese artista
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Solo fotos libres y utilizables

El sistema SHALL aceptar un archivo solo si Commons declara una licencia libre de la lista permitida, es una imagen
JPEG, PNG o WebP y mide al menos 250 px por lado. SHALL verificarlo al enviar la sugerencia y de nuevo al publicarla.
Antes de enviar SHALL mostrar la miniatura, el autor, la licencia y el enlace a la página del archivo. La vista previa
SHALL exigir lo mismo que reportar y SHALL limitarse a 30 por persona y hora (`429`). Si Commons no responde a tiempo,
SHALL responder `503` sin escribir nada.

#### Scenario: Vista previa

- **WHEN** Ana pega un enlace válido y pide verlo
- **THEN** ve la miniatura con autor y licencia, y todavía no se creó ningún reporte

#### Scenario: Licencia no libre

- **WHEN** el archivo declara una licencia no comercial o ninguna
- **THEN** la API la rechaza explicando que la licencia no es libre y no crea nada

#### Scenario: No es una foto

- **WHEN** el enlace es de un audio, un PDF o una imagen de menos de 250 px de lado
- **THEN** la API la rechaza y explica el motivo

#### Scenario: Archivo inexistente

- **WHEN** el archivo no existe en Commons
- **THEN** la API lo rechaza y no crea nada

#### Scenario: Commons caído

- **WHEN** Commons no responde al verificar
- **THEN** la API responde `503`, no crea nada y el formulario conserva lo escrito

### Requirement: Revisión y publicación

La cola de curación SHALL mostrar de cada sugerencia la miniatura propuesta junto a la foto actual, si la hay, con
autor, licencia y enlace al archivo. Publicar SHALL exigir `catalog.curate`, volver a verificar el archivo y, en un solo
paso, poner la foto en la ficha con su crédito, cerrar la sugerencia, registrar quién lo hizo y avisar a quien la
envió. Si el archivo ya no cumple, SHALL NOT publicarse y la sugerencia SHALL seguir abierta.

#### Scenario: Publicar

- **WHEN** quien cura publica una sugerencia
- **THEN** la página del artista muestra la foto con su autor y licencia, y quien la sugirió recibe un aviso que enlaza
  al artista

#### Scenario: La licencia cambió

- **WHEN** al publicar, Commons ya no declara una licencia permitida
- **THEN** la API responde `409`, la ficha no cambia y la sugerencia sigue pendiente

#### Scenario: Rechazar

- **WHEN** quien cura rechaza la sugerencia con una nota
- **THEN** la ficha no cambia y quien la envió recibe la nota

#### Scenario: Sin permiso

- **WHEN** una persona sin `catalog.curate` llama a la API de publicación
- **THEN** la API responde `403 ROLE_REQUIRED` y no cambia nada

### Requirement: Volver a la foto automática

En un artista con foto elegida, quien tiene `catalog.curate` SHALL poder volver a la foto automática, tras confirmarlo:
la elegida SHALL quitarse y el artista SHALL volver a regirse por la imagen de Wikidata. La acción SHALL registrarse.

#### Scenario: Foto equivocada publicada

- **WHEN** quien cura vuelve a la foto automática en un artista cuya entidad de Wikidata tiene una imagen libre
- **THEN** la ficha muestra esa imagen con su crédito

#### Scenario: Sin imagen en Wikidata

- **WHEN** quien cura vuelve a la foto automática en un artista sin enlace a Wikidata
- **THEN** el artista queda sin foto

