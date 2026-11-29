## ADDED Requirements

### Requirement: Corridas plegadas como estante de carátulas

En `/activity`, una corrida plegada del feed cuyos elementos tienen un objetivo de catálogo (valoraciones, escuchas, favoritos, altas de
colección y «En tu búsqueda») SHALL mostrarse como un estante: cada elemento con su carátula (o el disco de reserva si no la tiene), su
título enlazado y, si es una valoración, la nota en la forma compacta (`★ 4,5`, o `★ 86/100` con puntaje detallado). El estante SHALL
mostrar como máximo 4 elementos; si la corrida tiene más, SHALL agregar «y N más» hacia el perfil del autor. La línea de metadato (autor,
verbo y fecha) SHALL conservarse sobre el estante. Las corridas de «seguir a un usuario» y «seguir a un artista» SHALL conservar la lista de
texto. Fuera de `/activity` la corrida plegada SHALL NOT cambiar.

#### Scenario: Valoraciones agrupadas con carátula

- **WHEN** «Recientes» pliega 4 valoraciones de una misma persona, una de ellas con puntaje 86
- **THEN** la fila muestra «valoró 4 discos» y debajo 4 carátulas con su título, una con `★ 86/100` y las demás con `★` y su nota en
  estrellas

#### Scenario: Más de cuatro elementos

- **WHEN** una corrida plegada tiene 6 valoraciones
- **THEN** el estante muestra 4 y un enlace «y 2 más» al perfil del autor

#### Scenario: Sin carátula

- **WHEN** un elemento del estante es una canción o un disco sin carátula
- **THEN** su lugar muestra el disco de reserva, con el mismo tamaño que las carátulas

#### Scenario: /me/feed sin cambios

- **WHEN** `/me/feed` pliega 3 valoraciones de una persona
- **THEN** se muestran como hoy, en una línea de texto con la nota compacta entre paréntesis

### Requirement: Lectura de la actividad

En `/activity`, el cuerpo de los comentarios y de las notas de escucha SHALL mostrarse en la tipografía de lectura (serif) a 16 px como
mínimo. La línea de metadato (autor, verbo, tema y fecha) SHALL mostrarse a 13 px y los encabezados de bloque de fecha a 12 px como mínimo.
Fuera de `/activity` estos tamaños SHALL NOT cambiar.

#### Scenario: Comentario legible

- **WHEN** «Recientes» muestra un comentario de dos líneas
- **THEN** el texto del comentario se ve en serif a 16 px, con su borde a la izquierda

#### Scenario: Metadato en el teléfono

- **WHEN** se abre `/activity` en un viewport de 390 px
- **THEN** ninguna línea de metadato ni encabezado de fecha baja de 12 px y ninguna línea termina en «·»

## MODIFIED Requirements

### Requirement: Tarjeta de reseña

En `/activity`, una entrada de reseña —sola o fusionada con su valoración o comentario—
SHALL presentarse como una tarjeta de lectura: estrellas (si hay valoración), titular de la
reseña (si existe), un extracto del cuerpo plegado a un máximo de 4 líneas y un enlace "Leer
reseña" a la página de la reseña.

La fila de una reseña SHALL tener más peso que una valoración suelta: desde 640 px su carátula SHALL medir 96 px (el doble que la de una
valoración). El titular SHALL mostrarse a 20 px y el extracto en la tipografía de lectura (serif) a 16 px.

#### Scenario: Reseña larga

- **WHEN** "Recientes" incluye una reseña cuyo cuerpo ocupa más de 4 líneas
- **THEN** la tarjeta muestra las primeras líneas y un enlace "Leer reseña" que abre
  `/review/...` de esa reseña

#### Scenario: Reseña junto a una valoración suelta

- **WHEN** en un viewport de 1440 px «Recientes» muestra una reseña seguida de una valoración sin texto
- **THEN** la carátula de la reseña mide 96 px y la de la valoración 48 px, y el titular de la reseña se ve más grande que el título del
  disco valorado
