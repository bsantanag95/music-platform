## MODIFIED Requirements

### Requirement: Feed de actividad de usuarios seguidos

El sistema SHALL exponer, para un usuario autenticado, un feed de actividad v1 compuesto por
las actividades visibles de los usuarios a los que sigue con relación aceptada: escuchas
(`listen_entry`), favoritos, eventos de listas (creación o actualización de metadatos),
ratings vigentes, comentarios, **reseñas de álbum vigentes**, **Caminos creados y
completados**, **altas en la colección física** y **altas en "En tu búsqueda"** (wishlist). El feed SHALL ordenar las
actividades de la más reciente a la más antigua con paginación por cursor
(`{ entries, pageSize, nextCursor, hasNext }`): la primera página se pide sin cursor y cada página siguiente con el
`nextCursor` de la anterior, que es opaco para el cliente. Recorrer las páginas siguiendo `nextCursor` SHALL devolver cada
entrada visible exactamente una vez, en orden, sin importar cuántas fuentes la compongan ni cómo se repartan entre ellas,
y `nextCursor` SHALL ser `null` cuando no hay más entradas. El sistema SHALL aplicar la misma regla de visibilidad de
actividades ajenas que el perfil: cada actividad solo aparece si es visible para el lector
según audiencia, visibilidad del perfil del autor y bloqueos. Sin sesión, la petición SHALL
responder `401` con código `AUTH_REQUIRED`.

El sistema SHALL aceptar tres parámetros de filtro opcionales, combinables entre sí y
aplicados sobre la composición completa (no solo sobre la página ya cargada): `kind`
(acotar a un único tipo de actividad entre `listen`, `favorite`, `list`, `rating`,
`comment`, `review`, `collection`, `wanted` o `camino`), `authorId` (acotar a un único autor, que SHALL pertenecer a los
seguidos con relación aceptada del lector), y `q` (coincidencia parcial, sin distinguir
mayúsculas ni acentos exactos, sobre el título del objetivo de cada entrada — nombre de
artista, álbum o canción, o el título del Camino; el texto de comentarios, notas de escucha y cuerpo de reseñas NO
SHALL considerarse en la búsqueda). Sin ninguno de estos parámetros, el comportamiento
SHALL ser idéntico al de una consulta sin filtros. Un `kind` fuera del enum cerrado, o un
`authorId` que no pertenezca a los seguidos aceptados del lector, SHALL responder `400` con
código `VALIDATION_ERROR`.

#### Scenario: Feed de un usuario con seguidos
- **WHEN** un usuario autenticado que sigue a otros con relación aceptada consulta su feed
- **THEN** ve las escuchas, favoritos, eventos de listas, ratings, comentarios, reseñas,
  eventos de Camino y altas de colección y de wishlist visibles de esos seguidos, ordenados de la más reciente a la más antigua y paginados

#### Scenario: Sin sesión
- **WHEN** una petición sin sesión consulta el feed
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Seguido sin actividades visibles
- **WHEN** un seguido solo tiene actividades de audiencia `private` o no visibles para el
  lector
- **THEN** ninguna de esas actividades aparece en el feed

#### Scenario: Seguido con perfil privado y relación aprobada
- **WHEN** el lector sigue con relación aceptada a un perfil privado
- **THEN** el feed incluye las actividades `public` y `followers` de ese perfil

#### Scenario: Sin seguidos o feed vacío
- **WHEN** el usuario no sigue a nadie o ninguno de sus seguidos tiene actividades visibles
- **THEN** recibe una lista vacía con paginación válida, sin error técnico

#### Scenario: Paginación inválida
- **WHEN** se envía un tamaño de página fuera de rango o un cursor que no es uno emitido por el sistema
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Recorrer todas las páginas
- **WHEN** el lector carga la primera página y sigue pidiendo la siguiente con `nextCursor` hasta que es `null`
- **THEN** recibe todas las entradas visibles del feed exactamente una vez, de la más reciente a la más antigua, también
  cuando todas pertenecen a una sola fuente o cuando se filtra por un único tipo

#### Scenario: Filtro por tipo de actividad
- **WHEN** el lector consulta su feed con `kind=rating`
- **THEN** solo aparecen entradas de valoración de sus seguidos, con la misma paginación y
  reglas de visibilidad que el feed sin filtrar

#### Scenario: Filtro por tipo reseña
- **WHEN** el lector consulta su feed con `kind=review`
- **THEN** solo aparecen entradas de reseña de sus seguidos, con la misma paginación y
  reglas de visibilidad que el feed sin filtrar

#### Scenario: Tipo de actividad inválido
- **WHEN** el lector consulta su feed con un valor de `kind` que no pertenece al enum
  cerrado de tipos de actividad
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Filtro por autor seguido
- **WHEN** el lector consulta su feed con `authorId` de una persona que sigue con relación
  aceptada
- **THEN** solo aparecen entradas de esa persona, sujetas a las mismas reglas de
  visibilidad que el feed sin filtrar

#### Scenario: Autor fuera de los seguidos
- **WHEN** el lector consulta su feed con `authorId` de una persona a la que no sigue, o a
  la que sigue con relación pendiente (no aceptada)
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Búsqueda por texto sobre el objetivo
- **WHEN** el lector consulta su feed con `q` coincidiendo parcialmente con el título de un
  artista, álbum o canción
- **THEN** solo aparecen entradas cuyo objetivo coincide, sin distinguir mayúsculas ni
  acentos exactos

#### Scenario: La búsqueda no alcanza el cuerpo de comentarios o notas
- **WHEN** el lector consulta su feed con `q` coincidiendo con texto que solo aparece en el
  cuerpo de un comentario, de una nota de escucha o de una reseña, no en el título del
  objetivo
- **THEN** esa entrada no aparece en el resultado

#### Scenario: Filtros combinados
- **WHEN** el lector consulta su feed con `kind`, `authorId` y `q` a la vez
- **THEN** el resultado cumple las tres condiciones simultáneamente

#### Scenario: Filtros sin resultados
- **WHEN** una combinación de filtros no coincide con ninguna entrada visible para el
  lector
- **THEN** recibe una lista vacía con paginación válida, sin error técnico, distinguible
  por el cliente de "no sigue a nadie" o "ningún seguido tiene actividad"

#### Scenario: Filtro por tipo colección, wishlist o Camino
- **WHEN** el lector consulta su feed con `kind=collection`, `kind=wanted` o `kind=camino`
- **THEN** solo aparecen entradas de ese tipo de sus seguidos (para `camino`, tanto las de
  creación como las de completado), con las mismas reglas de visibilidad que el feed sin filtrar

#### Scenario: Búsqueda por el título de un Camino
- **WHEN** el lector busca con `q` un texto que coincide con el título de un Camino de un seguido
- **THEN** las entradas de ese Camino aparecen en el resultado
