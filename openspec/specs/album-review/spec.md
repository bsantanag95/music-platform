# album-review Specification

## Purpose

La reseña como entidad propia: la postura crítica del usuario sobre una obra —texto largo,
título opcional, rating asociado, editable, una vigente por (usuario, objetivo)—, distinta
del comentario conversacional. Misma forma de objetivo que `rating`/`comment` (3 FK
nullable + CHECK, no polimórfica). En esta versión la escritura se restringe a álbumes en
la capa de validación, no en el esquema.
## Requirements
### Requirement: Entidad reseña

El sistema SHALL persistir una reseña como una fila `review` con un autor (`user_id`),
exactamente un objetivo entre artista, álbum o canción —mediante tres columnas FK nullable
(`artist_id`, `release_group_id`, `recording_id`) y una restricción
`CHECK (num_nonnulls(...) = 1)`, la misma forma que `rating`, `comment`, `favorite` y
`listen_entry`—, un `title` **opcional** de 1 a 120 caracteres (nullable; el sistema SHALL
normalizar una cadena vacía a nulo), un `body` obligatorio de 1 a 10000 caracteres, y
marcas `created_at` / `updated_at`. El sistema SHALL NOT usar un identificador de objetivo
polimórfico sin FK.

Un usuario SHALL tener a lo sumo **una reseña vigente por objetivo** (índice único parcial
por columna de target, igual que `rating`). La reseña SHALL ser editable por su autor; no
es append-only.

El título SHALL presentarse como metadato secundario de la reseña —junto al autor y las
estrellas, no como encabezado— y SHALL omitirse por completo cuando es nulo.

#### Scenario: Reseña sobre un álbum

- **WHEN** un usuario autenticado con un rating propio sobre un álbum envía un título y un
  cuerpo válidos para ese álbum
- **THEN** el sistema crea la fila `review` asociada a ese usuario y ese `release_group`, y
  la devuelve en el listado del álbum

#### Scenario: Segunda reseña del mismo objetivo reemplaza a la primera

- **WHEN** un usuario que ya reseñó un álbum envía una reseña nueva para el mismo álbum
- **THEN** el sistema reemplaza el título y el cuerpo de su reseña vigente y no crea una
  segunda fila

#### Scenario: Reseña sin título

- **WHEN** un usuario con un rating propio sobre un álbum envía solo un cuerpo válido, sin
  título (o con título vacío)
- **THEN** el sistema crea la reseña con `title` nulo y el listado la muestra sin título

#### Scenario: Título o cuerpo fuera de rango

- **WHEN** un usuario envía una reseña con título de más de 120 caracteres, cuerpo vacío o
  cuerpo de más de 10000 caracteres
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ni modifica
  ninguna reseña

#### Scenario: Objetivo inexistente

- **WHEN** el objetivo de la reseña no corresponde a ningún artista, álbum ni canción
- **THEN** la API responde `404` con código `INVALID_TARGET` y no crea ninguna reseña

#### Scenario: Sesión requerida

- **WHEN** una petición sin sesión intenta crear, editar o borrar una reseña
- **THEN** la API responde `401` con código `AUTH_REQUIRED` y no modifica ninguna reseña

### Requirement: La reseña siempre lleva rating

El sistema SHALL exigir que exista un `rating` propio del autor sobre el objetivo para
crear una reseña; editar una reseña ya existente NO requiere rating (ver "Edición y
borrado físico de la reseña"). La petición de escritura SHALL aceptar `stars` (0.5 a 5 en
pasos de 0.5) y `detailedScore` (1 a 100, coherente con las estrellas) opcionales; cuando
se envían, el sistema SHALL hacer upsert del `rating` del autor con las mismas reglas de
validación que el endpoint de rating, dentro de la misma transacción que la escritura de
la reseña. Cuando no se envían `stars` y el autor no tiene un `rating` previo sobre el
objetivo, el sistema SHALL responder `400` con código `REVIEW_REQUIRES_RATING` y no
escribir nada. La reseña SHALL NOT almacenar las estrellas: el `rating` es la única fuente
de verdad y el listado de reseñas SHALL exponer el rating vigente del autor junto a cada
reseña.

#### Scenario: Crear reseña con estrellas en el mismo request

- **WHEN** un usuario sin rating previo sobre un álbum envía título, cuerpo y `stars: 4.5`
- **THEN** el sistema crea el `rating` de 4.5 estrellas y la reseña en una sola operación,
  y el listado muestra la reseña con 4.5 estrellas

#### Scenario: Crear reseña sin estrellas cuando ya existe rating

- **WHEN** un usuario que ya valoró un álbum con 4 estrellas envía solo título y cuerpo
- **THEN** el sistema crea la reseña y la muestra con las 4 estrellas vigentes

#### Scenario: Crear reseña sin estrellas y sin rating previo

- **WHEN** un usuario sin rating sobre un álbum envía solo título y cuerpo
- **THEN** la API responde `400` con código `REVIEW_REQUIRES_RATING` y no crea la reseña
  ni ningún rating

#### Scenario: Estrellas incoherentes con la valoración detallada

- **WHEN** una petición de reseña envía `stars` y `detailedScore` fuera de la banda que
  corresponde a esas estrellas (`detailed-score`), por ejemplo `stars: 4` con `detailedScore: 80`
- **THEN** la API responde `400` con código `INVALID_RATING` y no escribe la reseña ni el
  rating

#### Scenario: El rating mostrado es el vigente

- **WHEN** un usuario reseña un álbum con 3 estrellas y luego cambia su rating a 5 por el
  endpoint de rating
- **THEN** su reseña se muestra con 5 estrellas, sin haber tocado la reseña

#### Scenario: Editar una reseña sin rating

- **WHEN** un autor que borró su rating después de reseñar edita el título o el cuerpo de su
  reseña sin enviar `stars`
- **THEN** el sistema actualiza la reseña y no responde `REVIEW_REQUIRES_RATING`

### Requirement: Escritura de reseñas restringida a álbumes en esta versión

El sistema SHALL aceptar la creación y edición de reseñas únicamente cuando el objetivo es
un álbum (`release-group`). Para objetivos de tipo artista o canción, el sistema SHALL
responder `400` con código `REVIEW_TARGET_NOT_SUPPORTED` y un mensaje localizado que
indique que esas reseñas llegan más adelante. El **listado** de reseñas (`GET`) SHALL
responder normalmente para cualquier tipo de objetivo, devolviendo una lista vacía cuando
no hay reseñas. Esta restricción SHALL vivir en la capa de validación, no en el esquema:
la tabla `review` SHALL admitir las tres formas de objetivo desde su creación.

#### Scenario: Reseña de artista rechazada

- **WHEN** un usuario autenticado intenta crear una reseña sobre un artista
- **THEN** la API responde `400` con código `REVIEW_TARGET_NOT_SUPPORTED` y no crea
  ninguna fila

#### Scenario: Reseña de canción rechazada

- **WHEN** un usuario autenticado intenta crear una reseña sobre una canción
- **THEN** la API responde `400` con código `REVIEW_TARGET_NOT_SUPPORTED` y no crea
  ninguna fila

#### Scenario: Listado de reseñas de un objetivo no reseñable

- **WHEN** alguien consulta el listado de reseñas de un artista o una canción
- **THEN** la API responde `200` con una lista vacía y paginación válida, sin error

### Requirement: Listado de reseñas por objetivo

El sistema SHALL exponer un listado paginado de las reseñas de un objetivo
(`{ reviews, page, pageSize, hasNext }`), ordenado de la más reciente a la más antigua por
`created_at`. Cada entrada SHALL incluir el autor (`id`, `username`, `displayName`), el
título cuando existe (nulo en caso contrario), el cuerpo, el rating vigente del autor
sobre ese objetivo (estrellas y `detailedScore`, o nulo si el autor borró su rating
después de reseñar), y las fechas de creación y última edición. El listado SHALL ser público: cualquier visitante, con o sin
sesión, SHALL poder leerlo.

#### Scenario: Listar reseñas de un álbum

- **WHEN** alguien abre un álbum con varias reseñas
- **THEN** ve las reseñas de la más reciente a la más antigua, paginadas, cada una con su
  autor, su texto y las estrellas vigentes de ese autor

#### Scenario: Reseña cuyo autor borró su rating

- **WHEN** un autor borró su rating después de haber escrito la reseña
- **THEN** su reseña sigue apareciendo en el listado, con el rating en nulo

#### Scenario: Paginación inválida

- **WHEN** se solicita el listado con una paginación fuera de rango
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

### Requirement: Edición y borrado físico de la reseña

El sistema SHALL permitir al autor editar el título y el cuerpo de su reseña (y,
opcionalmente, su rating asociado en el mismo request) y SHALL actualizar `updated_at`. El
sistema SHALL permitir al autor borrar su reseña mediante `DELETE` físico, sin columna
`deleted_at`, historial ni recuperación (ADR 0009). El borrado de la reseña SHALL NOT
crear, modificar ni eliminar el `rating` del autor sobre ese objetivo. Editar o borrar una
reseña ajena SHALL responder `403` con código `PERMISSION_DENIED` sin tocar la fila.

#### Scenario: Editar la reseña propia

- **WHEN** el autor cambia el título o el cuerpo de su reseña
- **THEN** la reseña queda actualizada y `updated_at` avanza

#### Scenario: Borrar la reseña propia no toca el rating

- **WHEN** el autor borra su reseña de un álbum que valoró con 4 estrellas
- **THEN** la reseña se elimina de forma permanente y el rating de 4 estrellas del autor
  sobre ese álbum permanece intacto

#### Scenario: Editar o borrar una reseña ajena

- **WHEN** un usuario intenta editar o borrar una reseña que no le pertenece
- **THEN** la API responde `403` con código `PERMISSION_DENIED` y la reseña no cambia

#### Scenario: Borrado en cascada por objetivo o autor

- **WHEN** se elimina del catálogo el objetivo de una reseña, o se elimina la cuenta de su
  autor
- **THEN** la reseña se elimina en cascada por la FK correspondiente

### Requirement: Estrellas de la reseña con el control y la vista de estrellas
El compositor de reseñas SHALL pedir las estrellas (cuando el usuario aún no valoró el álbum)
con el control de selección de estrellas de `rating-display`, no con botones numéricos, y
seguirá exigiendo una elección antes de publicar. El índice de reseñas y el artículo de una
reseña SHALL mostrar las estrellas vigentes del autor como la fila de estrellas de
`rating-display`, con la media estrella dibujada. Esto no cambia qué se guarda: las estrellas
siguen viviendo solo en el `rating`.

#### Scenario: Reseñar sin valoración previa
- **WHEN** un usuario que no valoró el álbum abre el formulario de reseña
- **THEN** ve el control de cinco estrellas con media estrella, y no puede publicar hasta
  elegir un valor

#### Scenario: Reseñar con valoración previa
- **WHEN** un usuario que ya valoró el álbum con 4 estrellas abre el formulario de reseña
- **THEN** el formulario no vuelve a pedir estrellas y la reseña se muestra con esas 4

#### Scenario: Reseña con media estrella en el índice
- **WHEN** el índice de reseñas lista una reseña de 3,5 estrellas
- **THEN** la fila muestra tres estrellas llenas, una media y una vacía

### Requirement: El compositor no sobrescribe la valoración vigente
El compositor de reseñas SHALL enviar `stars` únicamente cuando está mostrando el selector
de estrellas, es decir, cuando el usuario no tiene reseña ni valoración vigente sobre el
álbum. Cuando el usuario ya tiene una valoración vigente (porque la creó antes o la creó o
cambió desde el panel "Tu relación" durante la sesión), el compositor NO SHALL enviar un
valor de estrellas elegido antes, y publicar la reseña NO SHALL modificar ni el valor de la
valoración ni su puntaje detallado.

#### Scenario: Valorar en el panel después de elegir estrellas en el compositor
- **WHEN** un usuario sin valoración elige 3 estrellas en el compositor sin publicar, luego
  valora el álbum con 5 estrellas en el panel "Tu relación" y después publica la reseña
- **THEN** la reseña se publica sin enviar estrellas y la valoración del usuario sigue en 5
  estrellas, con su puntaje detallado si lo tenía

#### Scenario: Reseñar sin valoración previa
- **WHEN** un usuario sin valoración elige 4 estrellas en el compositor y publica la reseña
- **THEN** se crea la valoración de 4 estrellas junto con la reseña

#### Scenario: Valoración borrada después de elegir estrellas
- **WHEN** un usuario con valoración vigente la borra desde el panel y el compositor vuelve a
  mostrar el selector
- **THEN** el compositor exige elegir estrellas antes de poder publicar una reseña nueva

### Requirement: Cabecera del índice de reseñas del álbum

El índice de reseñas de la pestaña Reseñas SHALL conservar su título para lectores de
pantalla sin mostrarlo. El control de orden SHALL mostrarse solo cuando el álbum tiene al
menos dos reseñas visibles; con menos, no hay nada que ordenar.

#### Scenario: Una sola reseña

- **WHEN** el álbum tiene una reseña visible
- **THEN** la pestaña muestra la reseña sin control de orden

#### Scenario: Varias reseñas

- **WHEN** el álbum tiene tres reseñas visibles
- **THEN** la pestaña ofrece el orden Más recientes, Mejor nota y Peor nota

### Requirement: Índice de reseñas del álbum como lista

La pestaña Reseñas SHALL listar cada reseña con el monograma del autor, su titular (el
título o, sin título, un extracto del cuerpo) enlazado a la reseña, el autor, la fecha y
la nota. Cuando la reseña tiene título SHALL mostrar además hasta dos líneas del cuerpo.
El orden, la paginación y la apertura en modal SHALL mantenerse. Sin reseñas visibles, la
pestaña SHALL mostrar un estado vacío con título y descripción.

#### Scenario: Reseña con título

- **WHEN** una reseña se titula "Perfection" y su cuerpo tiene varios párrafos
- **THEN** la fila muestra "Perfection" enlazado, el autor, la fecha, la nota y las dos
  primeras líneas del cuerpo

#### Scenario: Reseña sin título

- **WHEN** una reseña no tiene título
- **THEN** el titular es el extracto del cuerpo y no se repite debajo

#### Scenario: Álbum sin reseñas

- **WHEN** un álbum no tiene reseñas visibles
- **THEN** la pestaña muestra el estado vacío "Todavía no hay reseñas de este álbum"

### Requirement: Formulario de reseña plegado

Para un usuario autenticado sin reseña propia del álbum, el formulario de reseña SHALL
empezar plegado tras una invitación con la acción "Escribir reseña". Esa acción, el
enlace del panel "Tu relación" y la llegada a `#your-review` SHALL abrirlo y enfocar el
cuerpo. El formulario SHALL limitarse al ancho de lectura de la página.

#### Scenario: Pestaña Reseñas sin reseña propia

- **WHEN** un usuario autenticado sin reseña propia abre la pestaña Reseñas
- **THEN** ve la invitación con "Escribir reseña" y no ve los campos del formulario

#### Scenario: Escribir desde la invitación

- **WHEN** pulsa "Escribir reseña"
- **THEN** el formulario se abre con el foco en el cuerpo de la reseña

### Requirement: Reseñas vacías en un solo bloque

La pestaña Reseñas de un álbum sin reseñas SHALL mostrar un único bloque que dice que todavía nadie reseñó el disco e incluye la acción
que corresponde: sin sesión, el enlace para iniciar sesión y reseñar; con sesión y sin reseña propia, "Escribir reseña", que abre el
formulario. La pestaña SHALL NOT repetir debajo una segunda invitación. Con reseñas, la invitación SHALL seguir debajo del índice.

#### Scenario: Sin reseñas y sin sesión

- **WHEN** una persona sin sesión abre la pestaña Reseñas de un álbum sin reseñas
- **THEN** ve un solo bloque «Todavía nadie reseñó este disco» con «Inicia sesión para reseñar», sin otra invitación debajo

#### Scenario: Sin reseñas y con sesión

- **WHEN** un usuario autenticado sin reseña propia abre esa pestaña
- **THEN** el bloque ofrece "Escribir reseña" y al pulsarlo se abre el formulario con el foco en el cuerpo

#### Scenario: Con reseñas

- **WHEN** el álbum tiene reseñas
- **THEN** la pestaña muestra el índice y, debajo, la invitación de siempre

### Requirement: Idioma de la reseña elegido por su autor

El formulario de reseña SHALL ofrecer un selector de idioma con «Detectar automáticamente» como valor inicial y la lista cerrada de idiomas. Al editar, SHALL
mostrar el idioma elegido antes por el autor, o «Detectar automáticamente» si lo detectó el sistema. La API SHALL aceptar `language` opcional al crear y editar
una reseña, con un código de la lista o `"auto"`. Un idioma elegido por el autor SHALL conservarse al editar el cuerpo sin enviar `language`; uno detectado
SHALL volver a detectarse. No enviar `language` al crear o reemplazar una reseña SHALL equivaler a `"auto"`.

#### Scenario: Publicar sin tocar el selector
- **WHEN** alguien publica una reseña de un párrafo en italiano sin cambiar el selector
- **THEN** la reseña queda con idioma `it`, detectado por el sistema

#### Scenario: Elegir el idioma
- **WHEN** alguien escribe una reseña en gallego y elige «gallego»
- **THEN** la reseña queda con idioma `gl`, elegido por su autor

#### Scenario: Editar el cuerpo de una reseña con idioma elegido
- **WHEN** el autor de esa reseña corrige una frase por la API sin enviar `language`
- **THEN** la reseña conserva `gl`

#### Scenario: Volver a la detección automática
- **WHEN** el autor edita su reseña y elige «Detectar automáticamente»
- **THEN** el sistema detecta el idioma sobre el cuerpo vigente

#### Scenario: Editar solo el título
- **WHEN** el autor cambia solo el título de su reseña
- **THEN** el idioma no cambia

#### Scenario: Idioma no admitido
- **WHEN** una petición envía un `language` que no es `"auto"` ni un código de la lista
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no escribe nada

