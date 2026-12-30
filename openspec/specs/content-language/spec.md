# content-language Specification

## Purpose
Las reseñas y los comentarios se escriben en cualquier idioma y conviven sin filtro ni traducción. Esta capacidad define cómo se conoce y se guarda el
idioma de cada texto, qué pasa cuando no se sabe, cómo lo indica la interfaz y cómo se completa lo publicado antes de guardarlo.
## Requirements
### Requirement: Idioma guardado de reseñas y comentarios

El sistema SHALL guardar, con cada reseña y cada comentario —respuestas y comentarios de duelos incluidos—, el idioma de su texto como un código de una lista
cerrada, o ningún valor cuando es desconocido. El sistema SHALL NOT suponer el idioma a partir del idioma de la interfaz, de la cuenta ni del país de su autor.

#### Scenario: Comentario en portugués desde la interfaz en español
- **WHEN** una persona publica «Que disco maravilhoso, não canso de ouvir» navegando en `/es`
- **THEN** el comentario queda guardado con idioma `pt`

#### Scenario: Respuesta en otro idioma que su raíz
- **WHEN** alguien responde en inglés, con una frase suficiente, a un comentario en español
- **THEN** la respuesta queda con idioma `en` y la raíz conserva `es`

### Requirement: Detección en el servidor propio

El sistema SHALL detectar el idioma en su propio servidor al publicar el texto y SHALL NOT enviarlo a un tercero para ello. Cuando el texto es demasiado corto
o el resultado no es fiable, el idioma SHALL quedar como desconocido. Un fallo de la detección SHALL NOT impedir publicar ni editar, y su registro SHALL NOT
incluir el texto.

#### Scenario: Texto demasiado corto
- **WHEN** alguien publica «Temazo!!»
- **THEN** el comentario se publica con idioma desconocido

#### Scenario: Falla el detector
- **WHEN** el detector lanza un error al publicar un comentario
- **THEN** el comentario se publica con idioma desconocido y el registro del error no contiene su texto

### Requirement: Nueva detección al editar un comentario

El sistema SHALL volver a detectar el idioma cada vez que se edita el texto de un comentario, y SHALL reemplazar el valor anterior también cuando el resultado
nuevo es desconocido.

#### Scenario: Comentario reescrito en otro idioma
- **WHEN** el autor de un comentario en español lo reemplaza por una frase suficiente en inglés
- **THEN** el comentario pasa a idioma `en`

#### Scenario: Comentario acortado
- **WHEN** el autor de un comentario en español lo deja en «Wow»
- **THEN** el comentario pasa a idioma desconocido

### Requirement: Idioma en las respuestas de la API

Toda respuesta de la API que incluya el texto de una reseña o un comentario SHALL incluir `language`, con el código o `null` si es desconocido.

#### Scenario: Listado de comentarios
- **WHEN** se pide el listado de comentarios de un álbum con uno en italiano y otro sin idioma conocido
- **THEN** el primero trae `language: "it"` y el segundo `language: null`

### Requirement: Texto marcado con su idioma real

Toda superficie de la web que muestre el texto de una reseña o un comentario SHALL marcarlo con su idioma en el atributo `lang`, o con `lang=""` si es
desconocido, y SHALL dejar que la dirección de escritura se resuelva según el propio texto.

#### Scenario: Reseña en francés dentro de la interfaz en español
- **WHEN** se muestra en `/es` una reseña con idioma `fr`
- **THEN** el elemento de su texto lleva `lang="fr"`

#### Scenario: Idioma desconocido
- **WHEN** se muestra un comentario sin idioma conocido
- **THEN** su texto lleva `lang=""` y no hereda el idioma de la página

#### Scenario: Entrada de un feed
- **WHEN** el feed muestra un comentario con idioma `en` en `/es`
- **THEN** su texto lleva `lang="en"` y la entrada no muestra etiqueta de idioma

### Requirement: Etiqueta de idioma

La fila de comentario, el índice de reseñas y las páginas de una reseña y de un comentario SHALL mostrar el nombre del idioma, escrito en ese mismo idioma y
sin bandera, solo cuando se conoce y difiere del idioma de la interfaz.

#### Scenario: Idioma distinto
- **WHEN** alguien ve en `/es` un comentario con idioma `pt`
- **THEN** la fila muestra «português» junto a la fecha, sin distinguir mayúsculas

#### Scenario: Mismo idioma que la interfaz
- **WHEN** alguien ve en `/es` un comentario con idioma `es`
- **THEN** la fila no muestra etiqueta de idioma

#### Scenario: Idioma desconocido sin etiqueta
- **WHEN** alguien ve un comentario sin idioma conocido
- **THEN** la fila no muestra etiqueta ni aviso

### Requirement: El idioma no cambia qué se ve

El idioma SHALL NOT ocultar, filtrar ni reordenar reseñas o comentarios, ni alterar conteos, promedios o notificaciones.

#### Scenario: Álbum con varios idiomas
- **WHEN** un álbum tiene comentarios en español, inglés y sin idioma conocido
- **THEN** el listado los muestra todos, en el mismo orden que sin el dato de idioma

### Requirement: Relleno del contenido anterior

El sistema SHALL ofrecer un proceso repetible que detecte el idioma del contenido que no lo tiene, con un modo que solo informe de conteos. El proceso
SHALL NOT cambiar la fecha de edición de las reseñas ni el idioma elegido por un autor.

#### Scenario: Relleno de una reseña anterior
- **WHEN** el proceso asigna idioma a una reseña publicada antes de este cambio
- **THEN** su `updated_at` no cambia y su posición en la actividad es la misma

#### Scenario: Modo de prueba
- **WHEN** se ejecuta el proceso en modo de prueba
- **THEN** informa de cuántos textos recibiría cada idioma y no escribe nada

