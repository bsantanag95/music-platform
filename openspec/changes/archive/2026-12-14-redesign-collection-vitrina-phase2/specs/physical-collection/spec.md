## ADDED Requirements

### Requirement: Buscador común "¿Ya lo tengo?"
En `/me/collection`, un único buscador SHALL buscar a la vez en las copias del dueño y en lo que
anda buscando. Con texto en el buscador y las dos consultas resueltas para ese texto, la página
SHALL responder en una frase si lo tiene (cuántas copias y en qué formatos) y si lo está buscando.
La respuesta SHALL anunciarse a lectores de pantalla. La página SHALL NOT mostrar la respuesta
mientras alguna consulta esté en curso o haya fallado, y SHALL NOT decir "No lo tienes" si hay un
filtro de edición activo: en ese caso SHALL decir que ninguna copia coincide con los filtros y
ofrecer quitarlos. Si no lo tiene ni lo busca, SHALL ofrecer buscar el texto en el catálogo. En la
colección ajena SHALL NOT existir esta respuesta.

#### Scenario: Lo tiene y lo busca en otra edición
- **WHEN** el dueño busca "tooth and nail", que tiene en vinilo y en CD y busca en cassette
- **THEN** la página responde "Tienes 2 (Vinilo y CD) y buscas 1" y muestra las copias y la
  variante buscada

#### Scenario: No lo tiene pero lo busca
- **WHEN** el dueño busca un álbum que solo está en su búsqueda
- **THEN** la página responde "No lo tienes, pero lo estás buscando"

#### Scenario: Ni lo tiene ni lo busca
- **WHEN** el dueño busca un álbum que no está en ninguna de las dos
- **THEN** la página responde "No lo tienes ni lo estás buscando" y ofrece buscarlo en el catálogo

#### Scenario: Con un filtro de edición activo
- **WHEN** el dueño tiene un álbum sin atributos, filtra por `limited-edition` y busca su título
- **THEN** la página dice que ninguna copia coincide con esos filtros y ofrece quitarlos, sin
  afirmar que no lo tiene

#### Scenario: Mientras busca
- **WHEN** el dueño cambia el texto y la respuesta del servidor aún no llega
- **THEN** la página no muestra la respuesta del texto anterior

#### Scenario: Falla una de las consultas
- **WHEN** la consulta de lo buscado falla
- **THEN** la página muestra el error de carga y no responde si lo tiene o lo busca

### Requirement: Búsqueda de la colección sin tildes ni signos
La búsqueda por texto (`q`) de la colección, propia y ajena, SHALL ignorar mayúsculas, tildes,
apóstrofos y demás signos, y SHALL exigir que cada palabra aparezca en el título del álbum o en el
nombre del artista acreditado. El conteo por formato SHALL usar la misma condición que el listado.

#### Scenario: Texto sin tilde
- **WHEN** el dueño busca "beyonce" y tiene un álbum de Beyoncé
- **THEN** la copia aparece

#### Scenario: Apóstrofo distinto
- **WHEN** el dueño busca "guns n' roses" y el catálogo escribe "Guns N’ Roses"
- **THEN** sus copias de ese artista aparecen

#### Scenario: Artista y título juntos
- **WHEN** el dueño busca "dokken tooth" y tiene "Tooth and Nail" de Dokken
- **THEN** la copia aparece

#### Scenario: Texto que es solo signos
- **WHEN** el dueño busca "%"
- **THEN** solo aparecen las copias cuyo título o artista contienen ese signo, no toda la colección

## MODIFIED Requirements

### Requirement: Colección propia en formato lista
El sistema SHALL permitir al usuario autenticado ver su colección completa en una superficie
única enriquecida —sin sub-navegación—, con paginación y mostrando por entrada el álbum (con su
carátula cuando exista), su artista, el formato, los atributos y la nota. El sistema SHALL
aceptar, combinables y aplicados en servidor sobre el conjunto completo:

- **búsqueda por texto** (`q`) sobre el título del álbum y el nombre del artista acreditado
  (ver "Búsqueda de la colección sin tildes ni signos");
- **filtro por formato** y **filtro por atributo** (un valor cada uno);
- **orden** (`sort`): recencia (default), alfabético por título, por artista, o por formato;
- **agrupación** (`group`): sin agrupar (`none`, default), por artista, por formato o por mes de
  alta (`date`).

La respuesta SHALL incluir el **conteo por formato** (`counts`), calculado sobre el conjunto
tras aplicar `q` y el filtro de atributo pero **ignorando** el filtro de formato, de modo que el
encabezado muestre siempre la distribución entre formatos, y el **total** de copias del usuario
sin ningún filtro (`total`). El encabezado SHALL presentar el conteo como **segmentos por
formato** (Todo y los cuatro formatos, cada uno con su cifra) que filtran al elegirlos; un
formato sin copias SHALL NOT mostrarse, salvo que sea el formato elegido (para poder salir de él). El segmento
elegido SHALL usar el color de acento. En la página propia, la fila SHALL terminar con un acceso
"Busco N", separado de los formatos, que lleva a la sección "En tu búsqueda" sin filtrar. El encabezado SHALL NOT incluir barras de
progreso, pendientes ni insignias de completitud.

#### Scenario: Ver la colección propia
- **WHEN** un usuario autenticado abre su página de colección
- **THEN** ve sus entradas paginadas, con la carátula del álbum cuando está disponible, en el
  modo de visualización que tenga elegido

#### Scenario: Buscar por título de álbum
- **WHEN** el usuario busca "rumours" en su colección
- **THEN** ve únicamente las entradas cuyo álbum coincide parcialmente con ese texto

#### Scenario: Buscar por artista acreditado
- **WHEN** el usuario busca "fleetwood" en su colección
- **THEN** ve las entradas cuyo artista acreditado coincide parcialmente con ese texto, aunque
  el título del álbum no coincida

#### Scenario: Filtrar por formato
- **WHEN** el usuario filtra su colección por `vinyl`
- **THEN** ve únicamente las entradas cuyo formato es `vinyl`, y el conteo por formato del
  encabezado sigue mostrando todos los formatos

#### Scenario: Filtrar por atributo
- **WHEN** el usuario filtra su colección por `limited-edition`
- **THEN** ve únicamente las entradas que tienen ese atributo

#### Scenario: Ordenar y agrupar
- **WHEN** el usuario ordena por artista y agrupa por formato
- **THEN** ve sus entradas seccionadas por formato y, dentro de cada sección, ordenadas por
  artista

#### Scenario: Filtros combinados sin resultados
- **WHEN** los filtros activos no dejan ninguna entrada
- **THEN** ve un estado vacío de "sin resultados" localizado, distinto del estado de colección
  vacía, con la opción de limpiar los filtros

#### Scenario: Colección vacía
- **WHEN** un usuario sin entradas abre su página de colección
- **THEN** ve un estado vacío localizado con una vía para ir a agregar discos desde el catálogo,
  y no un error técnico

#### Scenario: Paginación inválida
- **WHEN** se envía una paginación fuera de rango
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Sin agrupar por defecto
- **WHEN** el usuario abre su colección sin elegir agrupación
- **THEN** ve todas sus copias en una sola sección, ordenadas por recencia

#### Scenario: Elegir un formato desde el encabezado
- **WHEN** el usuario toca el segmento "Vinilo 3"
- **THEN** ve solo sus vinilos, el segmento queda marcado y los demás conservan su cifra

#### Scenario: Total sin filtros
- **WHEN** el usuario busca "dokken" en una colección de 13 copias
- **THEN** la respuesta sigue trayendo `total: 13`

#### Scenario: Formato sin copias
- **WHEN** el usuario no tiene ninguna copia en cassette
- **THEN** el encabezado no muestra el segmento "Cassette"

### Requirement: Página de la colección propia
La página `/me/collection` SHALL usar un ancho amplio (el mismo que Valoraciones) y el encabezado
alineado a la izquierda de las demás páginas propias de biblioteca, con una línea de descripción y la acción **"Añadir copia"**, que
abre el diálogo de acciones rápidas en la acción Colección. La página SHALL mostrar, sin pestañas,
las copias del dueño y debajo la sección "En tu búsqueda"; las cifras de ambas SHALL actualizarse al
quitar, deshacer, agregar o conseguir. La barra SHALL tener dos filas: los formatos con "Busco N", y
el buscador con "Filtros", la vista y "Seleccionar". En todos los anchos, los filtros de edición,
agrupación y orden SHALL quedar detrás de "Filtros", que indica cuántos hay activos. El formato, la
edición y la agrupación SHALL afectar solo a las copias; en modo selección la sección "En tu
búsqueda" SHALL ocultarse. La página SHALL mostrar un solo aviso de "Deshacer" a la vez. Un enlace
anterior con `tab=wanted` SHALL abrir la página en esa sección. Los filtros activos
(búsqueda, formato, atributo, orden y agrupación) SHALL escribirse en la URL
cuando difieren del valor por defecto, sin recargar la página, de modo que una recarga o un
enlace copiado muestren la misma selección. Con puntero grueso, los controles de cada entrada,
los formatos, el conmutador de modo y la barra de selección SHALL medir al menos 44 px de alto.
En modo selección, tocar la ficha de una copia SHALL marcarla o desmarcarla (sin abrir el álbum)
y la copia marcada SHALL distinguirse visualmente.

#### Scenario: Filtros en la URL
- **WHEN** el dueño filtra por `vinyl` y busca "dokken"
- **THEN** la URL pasa a incluir `format=vinyl&q=dokken` y, al recargar, ve la misma selección

#### Scenario: Valores por defecto fuera de la URL
- **WHEN** el dueño limpia los filtros
- **THEN** la URL queda en `/me/collection` sin parámetros

#### Scenario: Marcar tocando la ficha
- **WHEN** el dueño está en modo selección y toca la carátula de una copia
- **THEN** la copia queda marcada y resaltada, y la página no navega al álbum

#### Scenario: Pestañas con total
- **WHEN** el dueño tiene 13 copias y 6 variantes en búsqueda
- **THEN** la fila de formatos dice "Todo 13" y "Busco 6", sin pestañas

#### Scenario: La cifra sigue a los cambios
- **WHEN** el dueño quita una copia
- **THEN** la fila pasa a "Todo 12" sin recargar, y vuelve a 13 si deshace

#### Scenario: Añadir una copia desde la página
- **WHEN** el dueño pulsa "Añadir copia" y agrega un álbum en vinilo desde el diálogo
- **THEN** la estantería se recarga y muestra la copia nueva

#### Scenario: Filtros en móvil
- **WHEN** el dueño abre la página en una pantalla angosta con un atributo filtrado
- **THEN** ve el buscador y un botón "Filtros 1" que despliega edición, agrupación y orden

#### Scenario: Enlace anterior a la pestaña Busco
- **WHEN** el dueño abre `/me/collection?tab=wanted`
- **THEN** la página muestra la sección "En tu búsqueda" y la URL queda sin `tab`

#### Scenario: Filtrar por formato no toca lo buscado
- **WHEN** el dueño elige el formato Vinilo
- **THEN** la vitrina muestra solo vinilos y "En tu búsqueda" sigue igual

#### Scenario: Colección vacía con búsquedas
- **WHEN** el dueño no tiene copias y busca 3 álbumes
- **THEN** ve una línea que dice que aún no agregó copias y, debajo, sus 3 búsquedas

### Requirement: Quitar varias copias a la vez
En el modo selección de `/me/collection`, el dueño SHALL poder marcar todas las copias cargadas
de una vez y quitar las marcadas tras confirmarlo. Si alguna no se puede quitar, la colección
SHALL volver a su estado anterior y la superficie SHALL avisar del error. Quitar en lote SHALL
NOT ofrecer "Deshacer".

#### Scenario: Quitar tres copias
- **WHEN** el dueño marca tres copias, pulsa "Quitar" en la barra y lo confirma
- **THEN** las tres dejan la colección y la cifra "Todo" descuenta tres

#### Scenario: Cancelar el quitado en lote
- **WHEN** el dueño pulsa "Quitar" en la barra y luego "Cancelar"
- **THEN** no se quita ninguna copia y la selección se conserva

#### Scenario: Marcar todo
- **WHEN** el dueño pulsa "Seleccionar todo"
- **THEN** quedan marcadas todas las copias cargadas
