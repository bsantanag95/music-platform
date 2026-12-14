# lists Specification

## Purpose

Colecciones curadas de Fase 5: listas personales de un solo tipo de entidad (artista, álbum o
canción), propiedad de un único usuario, con título, descripción opcional, orden manual,
visibilidad por audiencia y edición/borrado por el propietario. Incluye la superficie propia
`/me/lists` —una sección con sub-navegación (Mis listas · Guardadas · Descubrir), tarjetas con
mosaico de portadas y conteo, búsqueda/filtro/orden y listas fijadas—, la vista pública en
perfiles y la acción contextual "añadir a lista". El **detalle de una lista** —propio en
`/me/lists/[listId]` (gestión interna: reordenar en tres modos de visualización, mover a
extremos, quitar, editar metadatos) y ajeno en `/users/[username]/lists/[listId]` (lectura sin
gestión, con atribución y Guardar/Seguir)— presenta los ítems en uno de tres modos
conmutables (Detallada · Índice · Gráfico) con preferencia global por visitante.
## Requirements
### Requirement: Crear una lista
El sistema SHALL permitir a un usuario autenticado crear una lista con título obligatorio,
descripción opcional, un `entityType` fijo entre `artist`, `release_group` y `recording`, un tema obligatorio del vocabulario
de temas de lista, un "sobre" opcional (un artista o un género, nunca ambos) y audiencia con valor `followers` por defecto.
Una lista nueva SHALL estar vacía. El formulario de creación y el panel rápido "Nueva lista" SHALL pedir el tema antes de
crear y SHALL NOT preseleccionar ninguno.

#### Scenario: Crear una lista válida
- **WHEN** un usuario autenticado crea una lista con título, tipo de entidad, tema y audiencia
- **THEN** el sistema crea la lista vacía con esos valores y la muestra en la superficie propia

#### Scenario: Crear una lista con "sobre"
- **WHEN** un usuario crea una lista con tema `start_here` y "sobre" el artista Pink Floyd
- **THEN** la lista se guarda con ese tema y ese "sobre", y la respuesta los expone

#### Scenario: Título requerido
- **WHEN** el usuario intenta crear una lista sin título
- **THEN** la API responde un error de validación y no crea ninguna lista

#### Scenario: Tema requerido
- **WHEN** el usuario intenta crear una lista sin tema o con un tema fuera del vocabulario
- **THEN** la API responde un error de validación y no crea ninguna lista

#### Scenario: Tipo de entidad inválido
- **WHEN** el usuario envía un `entityType` fuera de los tres permitidos
- **THEN** la API responde un error de validación y no crea ninguna lista

#### Scenario: "Sobre" inexistente
- **WHEN** el usuario envía un `subjectArtistId` o `subjectGenreId` que no existe
- **THEN** la API responde un error de validación y no crea ninguna lista

#### Scenario: Sesión requerida
- **WHEN** una request sin sesión intenta crear una lista
- **THEN** la API responde `401` con código `AUTH_REQUIRED` y no crea ninguna lista

### Requirement: Listas de un solo tipo de entidad
El sistema SHALL garantizar que todos los ítems de una lista correspondan al `entityType`
declarado en la lista. La API SHALL rechazar ítems cuyo tipo no coincida con el de la lista, y
la base de datos SHALL rechazarlos igualmente como red de seguridad.

#### Scenario: Agregar un ítem del tipo correcto
- **WHEN** un usuario agrega a una lista de álbumes un álbum existente
- **THEN** el álbum se agrega a la lista en la posición final

#### Scenario: Agregar un ítem de tipo distinto
- **WHEN** un usuario intenta agregar una canción a una lista de álbumes
- **THEN** la API responde un error de validación y no agrega el ítem

### Requirement: Agregar y quitar ítems
El sistema SHALL permitir al propietario agregar ítems al final de la lista y quitarlos. Un
mismo objetivo SHALL aparecer a lo sumo una vez por lista; agregarlo de nuevo SHALL NOT
duplicarlo. Quitar un ítem SHALL conservar el orden de los restantes. En el detalle propio, quitar SHALL ser inmediato y un aviso
(`role="status"`) SHALL ofrecer Deshacer durante 6 s, que devuelve el ítem a la posición que tenía.

#### Scenario: Agregar un ítem
- **WHEN** el propietario agrega un objetivo existente del tipo de la lista
- **THEN** el ítem queda al final de la lista y se refleja en el detalle

#### Scenario: Agregar un objetivo ya presente
- **WHEN** el propietario agrega un objetivo que ya está en la lista
- **THEN** no se duplica el ítem y la operación responde de forma idempotente

#### Scenario: Quitar un ítem
- **WHEN** el propietario quita un ítem de la lista
- **THEN** el ítem se elimina y el resto conserva su orden

#### Scenario: Ítem de una lista ajena
- **WHEN** un usuario intenta agregar o quitar ítems de una lista que no le pertenece
- **THEN** la API responde `404` con `LIST_NOT_FOUND` y no modifica la lista

#### Scenario: Deshacer quitar
- **WHEN** el propietario quita el tercer ítem de su lista y pulsa Deshacer en el aviso
- **THEN** el ítem vuelve a la lista en la tercera posición

### Requirement: Orden manual de la lista
El sistema SHALL permitir al propietario reordenar los ítems de una lista de forma manual,
persistiendo el nuevo orden en una única operación de reordenamiento. Las afordancias de
reordenamiento SHALL estar disponibles en cada modo de presentación del detalle: en los modos
Detallada e Índice mediante controles de mover una posición arriba o abajo, y en el modo
Gráfico mediante la selección de un ítem y una barra de acciones sobre la selección. El
sistema SHALL ofrecer además mover un ítem **al principio**, **al final** o **a una posición** elegida (1 a N) de la
lista, desde el menú ⋯ de la fila en Detallada e Índice.
Cualquiera de estas afordancias SHALL producir el mismo efecto: una única operación de
reordenamiento con el orden completo resultante. Cada control de reordenar y Quitar SHALL medir al menos 32 px
(44 px con puntero grueso), y un control que no aplica (mover al principio en el primer ítem, al final en el último)
SHALL NOT mostrarse, conservando su lugar para no desalinear las filas.

#### Scenario: Reordenar los ítems
- **WHEN** el propietario envía el orden deseado de los ítems de su lista
- **THEN** el sistema persiste el nuevo orden y el detalle lo refleja

#### Scenario: Reordenar una lista ajena
- **WHEN** un usuario intenta reordenar una lista que no le pertenece
- **THEN** la API responde `404` con `LIST_NOT_FOUND` y no modifica la lista

#### Scenario: Mover un ítem una posición
- **WHEN** el propietario mueve un ítem una posición arriba o abajo desde el modo Detallada o
  Índice
- **THEN** el orden se persiste en una sola operación y el nuevo orden se refleja en todos los
  modos

#### Scenario: Reordenar desde el modo Gráfico
- **WHEN** el propietario selecciona un ítem en el modo Gráfico y usa la barra de acciones
  para moverlo
- **THEN** el orden se persiste en una sola operación y la selección se anuncia de forma
  accesible

#### Scenario: Mover al principio o al final
- **WHEN** el propietario elige mover un ítem al principio o al final de la lista
- **THEN** el ítem queda en esa posición extrema y el resto conserva su orden relativo

#### Scenario: Extremos que no aplican
- **WHEN** el propietario ve el primer ítem de su lista
- **THEN** no aparecen "al principio" ni "subir" para ese ítem, y los demás controles quedan alineados con los de las
  otras filas

#### Scenario: Mover a una posición
- **WHEN** el propietario elige "Mover a la posición…" en el ítem 12 de una lista de 20 y escribe 2
- **THEN** el ítem queda segundo, el resto conserva su orden relativo y el cambio se persiste en una sola operación

### Requirement: Edición de la lista
El sistema SHALL permitir al propietario modificar el título, la descripción, la audiencia, el tema y el "sobre" de una
lista propia. El tema SHALL poder cambiarse por otro del vocabulario pero SHALL NOT volver a `NULL` una vez asignado. El
"sobre" SHALL poder cambiarse o quitarse (`null`). El `entityType` SHALL NOT ser modificable después de la creación. La
modificación de una lista ajena SHALL responder `404` con `LIST_NOT_FOUND`.

#### Scenario: Editar título, descripción y audiencia
- **WHEN** el propietario edita el título, la descripción o la audiencia de una lista propia
- **THEN** la lista queda actualizada y `updated_at` se actualiza por el trigger de la base de
  datos

#### Scenario: Cambiar el tema y quitar el "sobre"
- **WHEN** el propietario cambia el tema de una lista a `hidden_gems` y envía `subjectGenreId: null`
- **THEN** la lista queda con el tema nuevo y sin "sobre"

#### Scenario: Quitar el tema
- **WHEN** el propietario envía `theme: null` para una lista que ya tiene tema
- **THEN** la API responde un error de validación y la lista conserva su tema

#### Scenario: Modificación vacía
- **WHEN** el propietario envía una modificación sin ningún campo
- **THEN** la API responde un error de validación

#### Scenario: Editar una lista ajena
- **WHEN** un usuario intenta editar una lista que no le pertenece
- **THEN** la API responde `404` con `LIST_NOT_FOUND` y no modifica la lista

### Requirement: Borrado de la lista
El sistema SHALL permitir al propietario borrar una lista propia de forma física e
irreversible, eliminando también sus ítems. El borrado de una lista ajena SHALL responder
`404` con `LIST_NOT_FOUND`. La confirmación SHALL nombrar la lista, decir cuántos elementos se pierden
y avisar que no se puede deshacer; si el borrado falla, el error SHALL mostrarse junto a esa lista.

#### Scenario: Borrar una lista propia
- **WHEN** el propietario borra una lista propia tras confirmar la acción destructiva
- **THEN** la lista y sus ítems se eliminan de forma permanente

#### Scenario: Borrar una lista ajena
- **WHEN** un usuario intenta borrar una lista que no le pertenece
- **THEN** la API responde `404` con `LIST_NOT_FOUND` y no borra la lista

#### Scenario: Confirmación que nombra la lista
- **WHEN** el propietario elige eliminar "Best AOR songs", que tiene 4 elementos
- **THEN** un diálogo pregunta "¿Eliminar «Best AOR songs»?", dice que se pierden sus 4 elementos y que no se puede
  deshacer, y la lista solo se borra al confirmar

### Requirement: Lista de listas propias
El sistema SHALL permitir al usuario autenticado listar sus propias listas con paginación,
incluyendo por cada lista su título, descripción, tipo de entidad, audiencia, **cantidad de
ítems (`itemCount`) y las primeras carátulas disponibles de sus ítems (`coverThumbs`, hasta
un máximo fijo)** para la representación visual de la tarjeta. La respuesta SHALL aceptar
parámetros opcionales de **búsqueda por texto sobre el título de la lista (`q`), filtro por
tipo de entidad (`entityType`), filtro por tema (`theme`, uno del vocabulario o `none` para
las listas sin tema) y orden (`sort`, entre recencia y alfabético)**, combinables y
aplicados en el servidor sobre el conjunto completo de listas propias, no solo sobre la página
cargada. Las **listas fijadas** por el propietario SHALL aparecer primero, y dentro de cada
grupo (fijadas y no fijadas) el orden SHALL respetar el `sort` solicitado. Sin ningún
parámetro, el comportamiento SHALL ser equivalente al listado paginado por recencia previo,
ampliado con `itemCount` y `coverThumbs`. Un parámetro opcional `emptyLast=true` SHALL dejar, después de las fijadas, las
listas con elementos antes que las vacías, cada grupo según `sort` y sobre el conjunto completo; `/me/lists` SHALL pedirlo y
los selectores de "Añadir a lista" SHALL NOT pedirlo. En `/me/lists`, la búsqueda, el tipo, el tema y el orden elegidos SHALL reflejarse
en la URL (`q`, `type`, `theme`, `sort`, solo cuando difieren del valor por defecto y sin crear entradas de historial) y la página
SHALL abrirse con esos filtros; un valor inválido SHALL ignorarse. Cada acción de una tarjeta propia SHALL nombrar la
lista en su nombre accesible. La respuesta SHALL incluir `counts`, cuántas listas propias hay de cada tipo de entidad
contadas sin `q`, `entityType` ni `theme`, que la página usa como cifras de los segmentos de tipo y como total de la pestaña.

#### Scenario: Listar listas propias
- **WHEN** un usuario autenticado abre su página de listas
- **THEN** ve sus listas paginadas, con las fijadas primero y el resto ordenado por la más
  reciente, cada una con su conteo de ítems y sus carátulas disponibles

#### Scenario: Sin listas
- **WHEN** un usuario sin listas abre su página de listas
- **THEN** ve un estado vacío localizado y no un error técnico

#### Scenario: Buscar entre las listas propias
- **WHEN** el usuario filtra sus listas con `q` coincidiendo parcialmente con el título de
  alguna
- **THEN** solo aparecen sus listas cuyo título coincide, sin distinguir mayúsculas ni acentos
  exactos, con paginación válida

#### Scenario: Filtrar y ordenar las listas propias
- **WHEN** el usuario filtra por `entityType=release-group` y pide `sort=alpha`
- **THEN** solo aparecen sus listas de álbumes, ordenadas alfabéticamente, con las fijadas
  primero

#### Scenario: Conteo y carátulas de una lista sin ítems
- **WHEN** una lista propia no tiene ítems
- **THEN** su `itemCount` es `0` y su `coverThumbs` es una colección vacía, sin error

#### Scenario: Parámetros inválidos
- **WHEN** el usuario envía un `entityType` o un `sort` fuera de los valores permitidos, o una
  paginación fuera de rango
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Filtros que sobreviven a la recarga
- **WHEN** el usuario busca "aor", elige Canciones y recarga la página
- **THEN** la URL lleva `?q=aor&type=recording` y la página abre con esos filtros aplicados

#### Scenario: Cifras por tipo sin filtros
- **WHEN** el usuario tiene 7 listas de álbumes, 4 de artistas y 3 de canciones y busca "aor"
- **THEN** la respuesta trae `counts` 7 / 4 / 3 y la pestaña "Mis listas" muestra 14

#### Scenario: Filtrar por tema
- **WHEN** el usuario elige "Ranking personal" en el filtro de tema de "Mis listas" y recarga la página
- **THEN** la URL lleva `?theme=personal_ranking` y solo aparecen sus listas con ese tema

#### Scenario: Filtrar las listas sin tema
- **WHEN** el usuario abre `/me/lists?theme=none`
- **THEN** solo aparecen sus listas sin tema; si no hay ninguna, la página dice que todas tienen tema

#### Scenario: Vacías al final
- **WHEN** `/me/lists` pide `emptyLast=true` y la lista más reciente del usuario no tiene elementos
- **THEN** esa lista llega después de todas las no fijadas con elementos, también al paginar

#### Scenario: Fijada vacía
- **WHEN** una lista fijada no tiene elementos y se pide `emptyLast=true`
- **THEN** sigue apareciendo entre las fijadas

### Requirement: Listas ajenas visibles
El sistema SHALL exponer la lectura de las listas de un usuario por `username`, filtrando por
la matriz de visibilidad existente (bloqueos, perfil privado y relación de seguimiento). Si el
visitante no tiene permiso, la respuesta SHALL ser una lista vacía y SHALL NOT revelar si el
usuario tiene listas. Una lista no visible para el visitante SHALL comportarse como
inexistente (`404`). Si el `username` no existe, la respuesta SHALL ser `404` con código
`USER_NOT_FOUND`. Cada lista visible SHALL exponerse con su título, descripción, tipo de
entidad, dueño, **cantidad de ítems (`itemCount`) y las primeras carátulas disponibles de sus
ítems (`coverThumbs`)**, de forma que la tarjeta de una lista ajena se represente igual que la
de una lista propia. La superficie de lectura SHALL ofrecer sobre cada lista visible la acción
de guardarla o seguirla (ver capacidad `list-saves`), salvo sobre las listas del propio
usuario. El **detalle de una lista visible ajena** SHALL ser una página renderizada en
`/<locale>/users/[username]/lists/[listId]` que muestra los ítems con los mismos modos de
visualización que el detalle propio pero **sin controles de gestión**, junto con la atribución
al dueño (con enlace a su perfil), el tiempo relativo y la acción Guardar/Seguir. El detalle
de una lista no visible SHALL responder como inexistente sin revelar su existencia.

#### Scenario: Listas visibles de un perfil público
- **WHEN** un visitante consulta las listas de un perfil público
- **THEN** recibe únicamente las listas de audiencia `public`, cada una con su conteo de ítems
  y sus carátulas disponibles

#### Scenario: Seguidor aprobado de un perfil
- **WHEN** un seguidor aprobado consulta las listas de un perfil
- **THEN** recibe las listas de audiencia `public` y `followers`

#### Scenario: Perfil privado sin relación aprobada
- **WHEN** un visitante sin relación aprobada consulta las listas de un perfil privado
- **THEN** recibe una lista vacía sin indicar si el usuario tiene listas

#### Scenario: Detalle de una lista no visible
- **WHEN** un visitante pide el detalle de una lista que no es visible para él
- **THEN** la API responde `404` con `LIST_NOT_FOUND` sin revelar su existencia, y la página
  muestra el estado de no encontrado

#### Scenario: Detalle de una lista visible ajena
- **WHEN** un visitante abre el detalle de una lista ajena que le es visible
- **THEN** ve los ítems en el modo de visualización que tenga elegido, la atribución al dueño,
  el tiempo relativo y la acción Guardar/Seguir, sin ningún control de edición ni
  reordenamiento

#### Scenario: Bloqueo en cualquier dirección
- **WHEN** el visitante bloqueó al dueño o fue bloqueado por él
- **THEN** el visitante no ve ninguna lista del dueño

#### Scenario: Usuario inexistente
- **WHEN** se consultan las listas de un `username` que no existe
- **THEN** la API responde `404` con código `USER_NOT_FOUND`

#### Scenario: Paginación inválida
- **WHEN** se envía una paginación fuera de rango
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

### Requirement: Sección de listas con sub-navegación
El sistema SHALL presentar `/<locale>/me/lists` como una sección con navegación interna de
dos pestañas —**Mis listas** y **Guardadas**, cada una con su total— accesibles por teclado con
semántica de `tablist`/`tab`/`tabpanel`, seguidas de un enlace "Descubrir en Comunidad" a `/lists`. La pestaña activa
SHALL reflejarse en la URL mediante un parámetro (`?tab=`) para poder enlazarse y para sobrevivir a una recarga; un valor
de pestaña ausente o inválido SHALL resolver a "Mis listas", y `?tab=discover` SHALL redirigir a `/lists`. El encabezado
de la sección SHALL mostrar título, descripción y la acción "Nueva lista", visible en las dos pestañas, que abre un
diálogo con el formulario de creación (`?new=1` lo abre al cargar); al crear una lista SHALL abrirse su detalle. Los totales SHALL actualizarse al crear, borrar o
dejar de guardar una lista, sin recargar. Sin sesión, la ruta SHALL comportarse como el resto de `/me/*` (redirección a
inicio de sesión).

#### Scenario: Abrir la sección sin parámetro de pestaña
- **WHEN** un usuario autenticado abre `/me/lists` sin `?tab=`
- **THEN** ve la pestaña "Mis listas" activa, "Guardadas" disponible y el enlace a Comunidad

#### Scenario: Enlace directo a una pestaña
- **WHEN** el usuario abre `/me/lists?tab=saved`
- **THEN** ve la pestaña "Guardadas" activa, y al recargar sigue en esa pestaña

#### Scenario: Valor de pestaña inválido
- **WHEN** el usuario abre `/me/lists?tab=cualquier-cosa`
- **THEN** ve la pestaña "Mis listas" activa, sin error

#### Scenario: Navegación entre pestañas por teclado
- **WHEN** el usuario tiene el foco en la lista de pestañas y usa las flechas
- **THEN** el foco se mueve entre pestañas y activa la enfocada, según el patrón `tablist`

#### Scenario: Descubrir redirige a Comunidad
- **WHEN** el usuario abre `/me/lists?tab=discover`
- **THEN** llega a `/lists`

#### Scenario: Nueva lista desde Guardadas
- **WHEN** el usuario está en "Guardadas", pulsa "Nueva lista" y crea "Discos de 2026"
- **THEN** se abre el detalle de la lista nueva y, al volver a "Mis listas", el total de la pestaña es uno más

### Requirement: Fijar listas propias
El sistema SHALL permitir al propietario **fijar** y **desfijar** cada una de sus listas. Una
lista fijada SHALL ordenarse antes que las no fijadas en la superficie propia. Fijar es una
operación idempotente por lista y usuario: fijar una lista ya fijada, o desfijar una que no lo
está, SHALL NOT producir error. Fijar SHALL NOT alterar el orden manual de los ítems de la
lista ni su audiencia. Solo el propietario SHALL poder fijar sus listas; intentar fijar una
lista ajena SHALL responder `404` con `LIST_NOT_FOUND`.

#### Scenario: Fijar una lista propia
- **WHEN** el propietario fija una de sus listas
- **THEN** esa lista pasa a mostrarse antes que las no fijadas en su superficie propia

#### Scenario: Desfijar una lista propia
- **WHEN** el propietario desfija una lista que tenía fijada
- **THEN** la lista vuelve a ordenarse junto al resto según el orden vigente

#### Scenario: Fijar de forma idempotente
- **WHEN** el propietario fija una lista que ya estaba fijada
- **THEN** la operación responde sin error y no crea un estado duplicado

#### Scenario: Fijar una lista ajena
- **WHEN** un usuario intenta fijar una lista que no le pertenece
- **THEN** la API responde `404` con `LIST_NOT_FOUND` y no modifica nada

### Requirement: Mosaico de portadas de una lista
El sistema SHALL representar cada lista, en su tarjeta, con un mosaico compuesto por las
carátulas disponibles de sus primeros ítems (`coverThumbs`). Cuando un ítem no tiene carátula
—o la lista es de artistas o de canciones, que no exponen carátula— el mosaico SHALL usar la
silueta de disco del sistema (`DiscPlaceholder`) en lugar de un rectángulo vacío. Una lista
sin ítems SHALL mostrar un mosaico compuesto enteramente por la silueta de disco. El mosaico
SHALL ser decorativo a efectos de accesibilidad: el nombre y los metadatos de la lista SHALL
seguir siendo el contenido textual que la identifica.

#### Scenario: Lista de álbumes con carátulas
- **WHEN** una lista de álbumes tiene ítems con carátula disponible
- **THEN** su tarjeta muestra un mosaico con esas carátulas

#### Scenario: Lista de artistas o canciones
- **WHEN** una lista es de artistas o de canciones
- **THEN** su tarjeta muestra un mosaico de siluetas de disco, no rectángulos vacíos

#### Scenario: Lista con carátulas parciales
- **WHEN** una lista de álbumes tiene algunos ítems sin carátula
- **THEN** el mosaico combina las carátulas disponibles con siluetas de disco para el resto

#### Scenario: Lista vacía
- **WHEN** una lista no tiene ítems
- **THEN** su tarjeta muestra un mosaico de siluetas de disco y el conteo `0`

### Requirement: Modos de visualización del detalle de lista
El sistema SHALL presentar los ítems del detalle de una lista —propia o ajena visible— en uno
de tres modos de visualización conmutables, aplicables por igual a listas de artistas, álbumes
o canciones:

- **Detallada**: una fila por ítem con número de posición, carátula (o silueta de disco),
  título y, cuando corresponda, nombre del artista; los controles de gestión del propietario
  se muestran junto a cada fila.
- **Índice**: una fila de texto compacta por ítem, con número de posición y título, pensada
  para escanear y reordenar listas largas; los controles de gestión SHALL estar siempre
  visibles en la misma fila y ser accesibles por teclado.
- **Gráfico**: una cuadrícula de carátulas (o siluetas de disco) donde predomina lo visual; el
  título de cada ítem SHALL seguir siendo accesible como texto, no sólo como información
  auxiliar.

El conmutador de modo SHALL tener semántica de grupo de opciones excluyentes y ser navegable
por teclado. El modo elegido SHALL recordarse **por visitante y de forma global** (no por
lista) en el almacenamiento local del navegador; en ausencia de preferencia guardada el modo
por defecto SHALL ser **Detallada**. La preferencia guardada SHALL NOT viajar al servidor ni
afectar a otros visitantes. Hasta leer la preferencia, el detalle SHALL mostrar un marcador neutro en lugar de los
ítems, para no pintar el modo por defecto y saltar al guardado. El servidor SHALL renderizar el modo por defecto y la
reconciliación con la preferencia guardada SHALL ocurrir en el cliente sin pérdida de
contenido. Con `prefers-reduced-motion` el cambio de modo SHALL NOT animarse.

#### Scenario: Elegir un modo de visualización
- **WHEN** el visitante cambia el modo de visualización en el detalle de una lista
- **THEN** los ítems se re-presentan en ese modo y la elección se recuerda para las próximas
  listas que abra

#### Scenario: Preferencia global entre listas
- **WHEN** el visitante eligió el modo Gráfico en una lista y abre otra lista distinta
- **THEN** la segunda lista también se muestra en modo Gráfico

#### Scenario: Sin preferencia guardada
- **WHEN** un visitante sin preferencia guardada abre el detalle de una lista
- **THEN** ve el modo Detallada

#### Scenario: Almacenamiento local no disponible
- **WHEN** el navegador no permite leer ni escribir la preferencia
- **THEN** el detalle se muestra en el modo por defecto sin error

#### Scenario: Título accesible en el modo Gráfico
- **WHEN** el visitante recorre la cuadrícula del modo Gráfico con lector de pantalla o
  teclado
- **THEN** cada ítem expone su título como texto, no sólo como atributo visual

#### Scenario: Sin salto al modo guardado
- **WHEN** un visitante con el modo Gráfico guardado abre el detalle de una lista
- **THEN** los ítems aparecen directamente en Gráfico, sin pintarse antes en Detallada

### Requirement: Carátula representativa para ítems de canción
El sistema SHALL enriquecer cada ítem de tipo `recording` con la carátula de un álbum
representativo que contenga esa grabación, de modo que el modo Gráfico y el mosaico de la
tarjeta de una lista de canciones no queden compuestos siempre por siluetas de disco. Cuando
no exista ningún álbum con carátula para la grabación, el ítem SHALL seguir usando la silueta
de disco del sistema. Esta carátula es una ayuda visual: el título de la canción SHALL seguir
siendo el contenido que la identifica.

#### Scenario: Canción con álbum con carátula
- **WHEN** una lista de canciones tiene un ítem cuya grabación aparece en un álbum con
  carátula disponible
- **THEN** el ítem muestra esa carátula en el detalle y aporta al mosaico de la tarjeta

#### Scenario: Canción sin ninguna carátula disponible
- **WHEN** la grabación de un ítem no tiene ningún álbum con carátula
- **THEN** el ítem usa la silueta de disco, sin rectángulo vacío ni error

### Requirement: Acción "añadir a lista" en las páginas de catálogo
El sistema SHALL ofrecer en las páginas de artista, álbum y canción una acción autenticada
para añadir el objetivo a una de las listas propias compatibles, con estados de carga, éxito,
error y sesión requerida, y que SHALL NOT bloquear la carga del contenido musical.

#### Scenario: Acción sin sesión
- **WHEN** un visitante no autenticado pulsa añadir a lista en una página de catálogo
- **THEN** se le solicita iniciar sesión y no se modifica ninguna lista

#### Scenario: Añadir a una lista compatible
- **WHEN** un usuario autenticado añade el objetivo actual a una lista propia del tipo
  correspondiente
- **THEN** el objetivo queda en la lista y la UI lo confirma de forma accesible

#### Scenario: Sin listas compatibles
- **WHEN** el usuario no tiene listas compatibles con el tipo del objetivo
- **THEN** la UI ofrece la opción de crear una lista nueva y no bloquea la navegación

### Requirement: Señal de distribución de curaduría destacada

El sistema SHALL admitir marcar una `user_list` como **colección destacada** mediante una
tabla `user_list_featured` con una fila por lista destacada: `list_id` (clave primaria, FK
a `user_list` con borrado en cascada), `rank` (entero pequeño, **NOT NULL**, **UNIQUE**,
**> 0**) y `created_at`. La **presencia** de la fila SHALL significar "destacada"; su
ausencia, "no destacada". `rank` SHALL definir el orden ascendente en el riel de
colecciones destacadas de `/explore`, y su unicidad SHALL garantizar que ese orden sea
inequívoco. Las filas SHALL crearse y actualizarse mediante el proceso de siembra del
descubrimiento, no por una acción de usuario en la aplicación.

`user_list_featured` SHALL ser **únicamente una señal de distribución**: SHALL NOT
modificar la visibilidad, los permisos, la edición, la lectura, las métricas ni el
comportamiento de la `user_list`, y en particular **SHALL NOT tocar `user_list`** (ni su
`updated_at`, evitando así disparar eventos de feed — el mismo motivo por el que
`user_list_pin` es una tabla aparte). Solo habilita a que superficies que **opten
explícitamente** por consumir la curaduría destacada —hoy, únicamente `/explore`—
seleccionen y ordenen listas. Una lista destacada SHALL comportarse **exactamente igual**
que cualquier otra lista pública en la vista propia (`/me/lists`), la vista ajena
(`/users/[username]/lists`), la pestaña "Descubrir", la acción de guardar o seguir, los
eventos de feed y los bloques de Inicio.

#### Scenario: Lista destacada sigue siendo una lista pública normal

- **WHEN** una lista pública tiene una fila en `user_list_featured`
- **THEN** aparece en la pestaña "Descubrir" y en las vistas de lista con el mismo formato
  y comportamiento que cualquier lista pública, y se puede guardar o seguir igual

#### Scenario: Destacar una lista no dispara eventos de feed

- **WHEN** el proceso de siembra crea o actualiza la fila `user_list_featured` de una lista
- **THEN** `user_list.updated_at` no cambia y no se genera un evento de actualización de
  lista en el feed de quienes la siguen

#### Scenario: Rango editorial único y positivo

- **WHEN** el proceso de siembra intenta asignar un `rank` ya usado por otra lista
  destacada, o un valor menor o igual a cero
- **THEN** la operación falla y el conjunto de colecciones destacadas no queda con un orden
  ambiguo

#### Scenario: Borrar la lista quita su condición de destacada

- **WHEN** se borra una `user_list` que era destacada
- **THEN** su fila en `user_list_featured` se elimina en cascada y ya no aparece en el riel
  editorial

#### Scenario: Orden del riel editorial

- **WHEN** existen varias listas destacadas
- **THEN** el riel de colecciones destacadas de `/explore` las ordena de menor a mayor
  `rank`

### Requirement: Estantería de Mis listas y Guardadas
`/me/lists` SHALL mostrar las listas de Mis listas y de Guardadas como una estantería: el mosaico de carátulas a todo el
ancho de su columna, con el texto debajo, en dos columnas en pantallas angostas, tres desde `sm` y cinco desde `lg`. Las
fotos de artistas SHALL ser cuadradas. En Mis listas, las listas fijadas SHALL agruparse bajo "Fijadas", arriba de "Todas",
cuando haya alguna. Cada tarjeta propia SHALL mostrar el título con el menú ⋯ en la misma fila y una sola línea de datos: la
cantidad de elementos con su sustantivo y un ícono de quién la ve, con nombre accesible. El menú SHALL ofrecer "Fijar
arriba" o "Desfijar", "Editar datos…" (título, descripción y audiencia en un diálogo), "Ver como la ven otros" (solo si no
es privada) y "Eliminar lista…". Las listas propias vacías y no fijadas SHALL agruparse al final, bajo "Por empezar", en
filas con su título, su tema, un enlace al buscador según el tipo y el menú ⋯. Una lista vacía fijada o guardada SHALL
mostrar, en lugar del mosaico, un recuadro que dice qué se puede agregar.

#### Scenario: Fijadas arriba
- **WHEN** el usuario tiene dos listas fijadas entre catorce
- **THEN** ve "Fijadas" con esas dos y, debajo, "Todas" con las que tienen elementos

#### Scenario: Editar sin abrir la lista
- **WHEN** el usuario elige "Editar datos…" en el menú de "80s Rock" y cambia la audiencia a Pública
- **THEN** el diálogo guarda el cambio y el ícono de la lista pasa a llamarse "Público" sin salir de la página

#### Scenario: Lista vacía
- **WHEN** una lista de álbumes propia y no fijada no tiene ítems
- **THEN** aparece en "Por empezar" con "Buscar álbumes", sin mosaico

### Requirement: Una lista oculta no se lee desde la vista ajena
La vista de lectura de una lista ajena SHALL responder `404` si la lista está oculta por moderación, aunque su audiencia
la permita. El dueño SHALL seguir viendo y gestionando su lista oculta.

#### Scenario: Visitante con la dirección directa
- **WHEN** un visitante abre la dirección de una lista pública oculta por moderación
- **THEN** la respuesta es `404`

#### Scenario: Dueño de una lista oculta
- **WHEN** el dueño abre su lista oculta en `/me/lists/<id>`
- **THEN** la ve y la puede gestionar

