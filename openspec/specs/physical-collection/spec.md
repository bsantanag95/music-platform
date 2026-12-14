# physical-collection Specification

## Purpose

Declaración de coleccionismo físico de Fase 5 (cambio `add-physical-collection`): opción por
álbum (`release_group`) para registrar y presumir las copias en soporte físico que posee cada
usuario, mostradas en formato de lista. Cada entrada tiene un formato de un conjunto cerrado,
cero o más atributos de edición de un vocabulario cerrado, una nota libre corta opcional y
audiencia propia. No es un toggle: se permiten varias entradas por álbum. Formato y atributos
son 100% dato del usuario — el catálogo no modela soporte físico. Incluye la acción en la
página de álbum y —desde `rework-collection-section`— la estantería propia `/me/collection`:
superficie única con tres modos de visualización a elegir (Vitrina / Lomos /
Lista, preferencia local global), toolbar de búsqueda (título o artista) / filtro / orden /
agrupación, conteo por formato en el encabezado, edición de cada copia en línea y cambio de
audiencia en lote. La sección del perfil hereda esa estantería en modo lectura, filtrada por la
matriz de visibilidad.
## Requirements
### Requirement: Agregar una entrada de colección
El sistema SHALL permitir a un usuario autenticado agregar a su colección física una entrada
sobre un álbum (`release_group`) válido. Cada entrada SHALL registrar un formato obligatorio,
cero o más atributos de edición, una nota libre opcional y una audiencia. La operación SHALL
crear siempre una entrada nueva: no es un toggle idempotente.

#### Scenario: Agregar un álbum a la colección
- **WHEN** un usuario autenticado agrega un álbum válido a su colección indicando un formato
- **THEN** el sistema crea una entrada nueva y la refleja en la superficie propia

#### Scenario: Álbum inexistente
- **WHEN** el usuario intenta agregar una entrada cuyo `releaseGroupId` no existe
- **THEN** la API responde `404` con código `ALBUM_NOT_FOUND` y no crea ninguna entrada

#### Scenario: Objetivo que no es un álbum
- **WHEN** la request apunta a un id que no corresponde a un `release_group`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ninguna entrada

#### Scenario: Sesión requerida
- **WHEN** una request sin sesión intenta agregar una entrada de colección
- **THEN** la API responde `401` con código `AUTH_REQUIRED` y no modifica ninguna colección

### Requirement: Formato de la entrada
El sistema SHALL exigir en cada entrada un formato dentro de un conjunto cerrado de soportes
físicos: `vinyl`, `cd`, `cassette` y `other`. El sistema SHALL rechazar cualquier otro valor.
Formatos digitales quedan deliberadamente fuera: la colección modela medios físicos.

#### Scenario: Formato válido
- **WHEN** el usuario agrega una entrada con formato `vinyl`
- **THEN** la entrada se crea con ese formato

#### Scenario: Formato fuera del conjunto
- **WHEN** el usuario agrega una entrada con un formato que no pertenece al conjunto cerrado
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

#### Scenario: Formato ausente
- **WHEN** el usuario agrega una entrada sin indicar formato
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

### Requirement: Atributos de edición
El sistema SHALL permitir asociar a cada entrada cero o más atributos de un **vocabulario
cerrado y curado** que describe cualidades de la edición o de la copia (por ejemplo
`limited-edition`, `numbered`, `first-press`, `reissue`, `remaster`, `anniversary-edition`,
`deluxe-edition`, `colored-vinyl`, `picture-disc`, `180g`, `gatefold`, `box-set`,
`regional-edition`, `bonus-tracks`, `extra-disc`, `signed`, `promo`). Los atributos son
descriptores, no afirmaciones de identidad de catálogo. El sistema SHALL rechazar valores
fuera del vocabulario y SHALL ignorar duplicados dentro de la misma entrada.

Los atributos de soporte exclusivos de vinilo (`colored-vinyl`, `picture-disc`, `180g`,
`gatefold`) SHALL ir solo con el formato `vinyl`. El sistema SHALL rechazar un alta o una
edición que combine uno de ellos con otro formato. Cuando una edición cambia solo el formato a
uno que no es vinilo, el sistema SHALL quitar esos atributos de la entrada. Al editar una
entrada heredada que ya tiene la combinación incoherente, el formulario SHALL avisar qué
atributo no aplica al formato y SHALL quitarlo al guardar.

#### Scenario: Entrada sin atributos
- **WHEN** el usuario agrega una entrada sin atributos
- **THEN** la entrada se crea con una lista de atributos vacía

#### Scenario: Atributos válidos
- **WHEN** el usuario agrega una entrada con atributos `limited-edition` y `colored-vinyl`
- **THEN** la entrada se crea con esos dos atributos

#### Scenario: Atributo fuera del vocabulario
- **WHEN** el usuario agrega una entrada con un atributo que no pertenece al vocabulario cerrado
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

#### Scenario: Atributos duplicados
- **WHEN** el usuario envía el mismo atributo dos veces en una entrada
- **THEN** la entrada se guarda con ese atributo una sola vez

#### Scenario: Atributo de vinilo con otro formato
- **WHEN** el usuario agrega o edita una entrada con formato `cd` y el atributo `colored-vinyl`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no guarda el cambio

#### Scenario: Cambiar solo el formato
- **WHEN** el dueño cambia a `cd` el formato de una entrada en vinilo con `colored-vinyl` y
  `limited-edition`, sin enviar atributos
- **THEN** la entrada queda en `cd` con `limited-edition` y sin `colored-vinyl`

#### Scenario: Editar una entrada heredada incoherente
- **WHEN** el dueño abre la edición de una entrada en `cd` que tiene `colored-vinyl`
- **THEN** el formulario avisa que "Vinilo de color" no aplica a CD y, al guardar, la entrada
  queda sin ese atributo

### Requirement: Nota libre de la entrada
El sistema SHALL permitir una nota libre opcional por entrada, de hasta 140 caracteres, para
lo que el vocabulario de atributos no captura (detalles de prensado, arte de portada,
número de catálogo, estado de la copia). El sistema SHALL NOT interpretar, validar contra
catálogo ni sugerir contenido para la nota.

#### Scenario: Nota dentro del límite
- **WHEN** el usuario agrega una entrada con una nota de 140 caracteres o menos
- **THEN** la entrada se crea con esa nota

#### Scenario: Nota que excede el límite
- **WHEN** el usuario agrega una entrada con una nota de más de 140 caracteres
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

#### Scenario: Sin nota
- **WHEN** el usuario agrega una entrada sin nota
- **THEN** la entrada se crea sin nota y la superficie no muestra un subtítulo vacío

### Requirement: Múltiples entradas por álbum
El sistema SHALL permitir a un usuario tener varias entradas de colección para el mismo álbum,
con el mismo o distinto formato, para representar copias distinguibles (por ejemplo el vinilo
y el CD, o dos ediciones del mismo CD). El sistema SHALL NOT deduplicar ni bloquear una
entrada nueva por coincidir álbum y formato con otra existente.

#### Scenario: Mismo álbum en dos formatos
- **WHEN** el usuario agrega el mismo álbum en `vinyl` y luego en `cd`
- **THEN** la colección muestra dos entradas independientes para ese álbum

#### Scenario: Mismo álbum y formato, copias distintas
- **WHEN** el usuario agrega dos entradas del mismo álbum en `cd` con notas o atributos distintos
- **THEN** el sistema crea las dos entradas y ambas aparecen en la colección

### Requirement: Editar y quitar una entrada propia
El sistema SHALL permitir al dueño de una entrada editar su formato, atributos, nota y
audiencia, y eliminarla por su identificador, **desde la superficie `/me/collection`** además de
desde la página del álbum. La edición desde la estantería SHALL usar el mismo formulario de
formato/atributos/nota que el alta, con los atributos agrupados por tipo, presentado en una hoja
lateral que no desplaza la página, y SHALL reflejar el cambio de forma optimista, revirtiendo si
la API falla. Quitar una entrada que no existe o que no pertenece al usuario SHALL responder
`404` sin revelar su existencia.

En `/me/collection`, cada copia SHALL ofrecer un menú `⋯` con "Editar copia…", las tres
audiencias (marcada la vigente) y "Quitar", en la Vitrina y en la Lista junto a la
copia y, en todos los modos, dentro de su ficha. Tras quitar, la superficie SHALL ofrecer "Deshacer" durante unos segundos, que
vuelve a crear la copia con el mismo álbum, formato, atributos, nota y audiencia. El quitado
SHALL anunciarse a lectores de pantalla y, si falla, el error SHALL mostrarse junto a esa
entrada o, en Lomos, bajo las repisas con el nombre del álbum.

#### Scenario: Editar una entrada propia desde la estantería
- **WHEN** el dueño elige "Editar copia…" en el menú de una entrada en `/me/collection` y cambia
  su formato o sus atributos en la hoja lateral
- **THEN** la entrada queda actualizada, la superficie refleja el cambio de inmediato y, si la
  API falla, la ficha vuelve a su estado anterior con un aviso de error

#### Scenario: Cambiar la audiencia de una entrada desde la ficha
- **WHEN** el dueño elige otra audiencia en el menú `⋯` de una entrada
- **THEN** la entrada queda con la audiencia elegida sin necesidad de abrir la hoja de edición

#### Scenario: Quitar una entrada propia
- **WHEN** el dueño elimina una entrada propia por su identificador
- **THEN** la entrada se elimina y desaparece de la colección

#### Scenario: Quitar una entrada ajena o inexistente
- **WHEN** un usuario intenta eliminar una entrada que no es suya o no existe
- **THEN** la API responde `404` con código `COLLECTION_ENTRY_NOT_FOUND` y no elimina nada

#### Scenario: Sesión requerida para editar
- **WHEN** una request sin sesión intenta editar o eliminar una entrada
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Quitar desde la Estantería
- **WHEN** el dueño abre el menú `⋯` de una copia en modo Vitrina
- **THEN** el menú ofrece "Quitar" además de "Editar copia…" y las audiencias

#### Scenario: Deshacer un quitado
- **WHEN** el dueño quita una copia y pulsa "Deshacer" en el aviso
- **THEN** la copia vuelve a la colección con el mismo álbum, formato, atributos, nota y audiencia

#### Scenario: Falla al quitar
- **WHEN** la API falla al quitar una copia
- **THEN** la copia vuelve a su lugar y el error aparece junto a ella

#### Scenario: Atributos agrupados en la hoja
- **WHEN** el dueño edita una copia en CD
- **THEN** la hoja muestra los atributos bajo "Edición", "Soporte", "Región y contenido" y
  "Otros", sin las opciones exclusivas de vinilo

#### Scenario: Quitar desde Lomos
- **WHEN** el dueño abre la ficha de un lomo y elige "Quitar" en su menú `⋯`
- **THEN** la ficha se cierra, el lomo desaparece, la cifra del formato baja y puede deshacerlo

### Requirement: Audiencia de la entrada
El sistema SHALL permitir configurar la audiencia de cada entrada entre `private`, `followers`
y `public`. Una entrada nueva SHALL usar `followers` por defecto y el dueño SHALL poder
cambiarla después. Una entrada `private` SHALL ser visible solo para su dueño.

#### Scenario: Audiencia por defecto
- **WHEN** un usuario crea una entrada sin especificar audiencia
- **THEN** la entrada queda con audiencia `followers`

#### Scenario: Cambiar la audiencia de una entrada propia
- **WHEN** el dueño cambia la audiencia de una entrada a `public`
- **THEN** la entrada queda pública y visible en las superficies que lo permitan

#### Scenario: Entrada privada
- **WHEN** un visitante consulta una entrada de audiencia `private` que no es suya
- **THEN** esa entrada no aparece en ninguna superficie ajena

### Requirement: Colección propia en formato lista
El sistema SHALL permitir al usuario autenticado ver su colección completa en una superficie
única enriquecida —sin sub-navegación—, con paginación y mostrando por entrada el álbum (con su
carátula cuando exista), su artista, el formato, los atributos y la nota. El sistema SHALL
aceptar, combinables y aplicados en servidor sobre el conjunto completo:

- **búsqueda por texto** (`q`) sobre el título del álbum y el nombre del artista acreditado
  (ver "Búsqueda de la colección sin tildes ni signos");
- **filtro por formato** y **filtro por atributo** (un valor cada uno);
- **orden** (`sort`): recencia (default), alfabético por título, por artista (y, dentro de un mismo
  artista, por año de publicación y título, con las copias sin año al final), o por formato;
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

#### Scenario: Discos de un mismo artista
- **WHEN** el usuario ordena por artista y tiene tres discos de Dokken, de 1984, 1985 y 1987, agregados en otro orden
- **THEN** los ve seguidos y de 1984 a 1987

### Requirement: Colección ajena en el perfil
El sistema SHALL exponer la lectura paginada de la colección de un usuario por `username`,
filtrando por la matriz de visibilidad existente (bloqueos, perfil privado y relación de
seguimiento) aplicada a la audiencia de cada entrada. La superficie de lectura SHALL
presentarse con los mismos tres modos, buscador y filtros que la vista propia, en **modo lectura**:
sin edición, sin selección en lote, sin quitar y sin marcar cuáles copias son privadas. En Vitrina y
en Lomos, el visitante SHALL poder abrir la ficha de una copia, que
SHALL NOT mostrar su audiencia ni acciones de gestión. El visitante SHALL poder cambiar el modo de visualización (su preferencia es
local y global). La respuesta SHALL aceptar `q` y `sort` e incluir `counts`. Si el visitante no
tiene permiso, la respuesta SHALL ser una lista vacía y SHALL NOT revelar si el usuario tiene
colección. Si el `username` no existe, la respuesta SHALL ser `404` con código `USER_NOT_FOUND`.

#### Scenario: Colección visible de un perfil público
- **WHEN** un visitante consulta la colección de un perfil público
- **THEN** recibe únicamente las entradas de audiencia `public`, presentadas como la estantería
  en modo lectura

#### Scenario: Seguidor aprobado de un perfil
- **WHEN** un seguidor aprobado consulta la colección de un perfil
- **THEN** recibe las entradas de audiencia `public` y `followers`

#### Scenario: Perfil privado sin relación aprobada
- **WHEN** un visitante sin relación aprobada consulta la colección de un perfil privado
- **THEN** recibe una lista vacía sin indicar si el usuario tiene colección

#### Scenario: Bloqueo en cualquier dirección
- **WHEN** el visitante bloqueó al dueño o fue bloqueado por él
- **THEN** el visitante no ve ninguna entrada del dueño

#### Scenario: Sin controles de gestión en modo lectura
- **WHEN** un visitante mira la colección de otra persona
- **THEN** no ve el modo de selección, ni acciones de editar o quitar sobre ninguna entrada

#### Scenario: Usuario inexistente
- **WHEN** se consulta la colección de un `username` que no existe
- **THEN** la API responde `404` con código `USER_NOT_FOUND`

#### Scenario: Ficha en modo lectura
- **WHEN** un visitante activa una copia en la Vitrina o en los Lomos de otra persona
- **THEN** ve la ficha con formato, edición, nota, fecha de alta y "Ver álbum", sin audiencia ni
  "Editar copia"

### Requirement: Modos de visualización de la colección
El sistema SHALL presentar la colección —propia y en la vista de perfil— en tres modos de
visualización a elegir por el visitante:

- **Vitrina**: las copias dibujadas como objetos físicos sobre una repisa, donde predomina lo visual,
  con el título, el artista con el año del álbum y el formato al pie de cada una.
- **Lomos**: las copias de canto, en una repisa por formato (ver "Copias de canto").
- **Lista**: una tabla con miniatura, álbum con su año, artista, formato, edición, fecha de alta
  rotulada como tal y las acciones de la fila; la nota va bajo el título. En pantallas angostas el
  artista, el formato y la edición SHALL pasar bajo el título. La audiencia Pública o Seguidores
  SHALL mostrarse solo como un ícono discreto (con el nombre en la etiqueta accesible y al pasar el
  cursor); la Privada SHALL conservar su nombre y el color de acento. Cuando la colección se agrupa
  por artista, la fila SHALL NOT repetir el artista del encabezado.

La preferencia de modo SHALL guardarse **local por visitante** (no en servidor) y SHALL ser
**global** a la colección (no una preferencia por página ni por usuario mirado). El modo por
defecto SHALL ser **Vitrina**. Una preferencia guardada como Estantería SHALL valer como Vitrina, y una
guardada como Lista detallada o Índice SHALL valer como Lista. Un valor inválido o ausente SHALL caer
al modo por defecto sin error. El modo SHALL NOT viajar en la URL. Vitrina y Lista SHALL respetar el
orden y la agrupación elegidos; Lomos SHALL usar los suyos sin modificar lo elegido. Hasta leer la
preferencia guardada, o mientras se carga el orden de Lomos, la superficie SHALL mostrar un marcador
neutro en lugar de pintar un modo u orden y saltar a otro. Cuando una entrada no tiene carátula
resuelta, Vitrina y Lista SHALL usar la silueta de disco del sistema en lugar de un recuadro vacío.

#### Scenario: Elegir un modo de visualización
- **WHEN** el visitante cambia de "Vitrina" a "Lista"
- **THEN** la colección se re-renderiza en ese modo y la preferencia queda guardada localmente

#### Scenario: La preferencia persiste entre páginas y recargas
- **WHEN** el visitante que eligió "Lomos" recarga o navega a la colección de otra persona
- **THEN** la colección se muestra en "Lomos" sin volver a pedirle la elección

#### Scenario: Preferencia de una vista retirada
- **WHEN** el visitante tenía guardado "Índice" o "Lista detallada"
- **THEN** la colección se muestra en "Lista"

#### Scenario: Preferencia inicial o corrupta
- **WHEN** el visitante no tiene preferencia guardada, o el valor guardado no es un modo válido
- **THEN** la colección se muestra en "Vitrina" sin error

#### Scenario: Entrada sin carátula
- **WHEN** una entrada apunta a un álbum sin carátula resuelta
- **THEN** la Vitrina y la Lista muestran la silueta de disco del sistema, y en Lomos su lomo es neutro

#### Scenario: Sin salto de modo al cargar
- **WHEN** el visitante que eligió "Lista" abre la colección
- **THEN** ve un marcador neutro hasta que se lee su preferencia y luego la Lista, sin pintar
  antes la Vitrina

#### Scenario: Año del álbum
- **WHEN** una copia es de un álbum publicado en 1987
- **THEN** su ficha dice "Guns N' Roses · 1987" junto al título

#### Scenario: Audiencia en la Lista
- **WHEN** el usuario ve en Lista una copia para Seguidores y otra Privada
- **THEN** la primera muestra solo el ícono de audiencia y la segunda el ícono con "Privado"

### Requirement: Cambio de audiencia en lote de entradas de colección
El sistema SHALL permitir al dueño cambiar la audiencia de varias entradas propias a la vez, de
forma idempotente, mediante una operación de lote que acepta entre 1 y 50 identificadores y una
audiencia destino (`private`, `followers` o `public`). Los identificadores que no existen o que
no pertenecen al usuario SHALL ignorarse sin afectar al resto. Si ninguno de los
identificadores corresponde a una entrada propia, la API SHALL responder `404` con código
`COLLECTION_ENTRY_NOT_FOUND`. La operación SHALL NOT crear, modificar ni eliminar favoritos,
escuchas, ratings, comentarios ni listas.

#### Scenario: Cambiar la audiencia de varias entradas
- **WHEN** el dueño selecciona tres entradas y elige la audiencia `public`
- **THEN** las tres quedan con audiencia `public` en una sola operación

#### Scenario: Idempotencia
- **WHEN** el dueño aplica la misma audiencia que las entradas ya tienen
- **THEN** la operación termina con éxito y no cambia nada

#### Scenario: Identificadores ajenos o inexistentes en el lote
- **WHEN** el lote incluye ids de entradas de otro usuario o que no existen junto a ids propios
- **THEN** solo cambian las entradas propias del lote y las demás se ignoran

#### Scenario: Lote sin ninguna entrada propia
- **WHEN** todos los ids del lote son ajenos o inexistentes
- **THEN** la API responde `404` con código `COLLECTION_ENTRY_NOT_FOUND` y no cambia nada

#### Scenario: Lote fuera de rango
- **WHEN** el lote llega vacío o con más de 50 identificadores
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no cambia nada

#### Scenario: Sesión requerida
- **WHEN** una request sin sesión intenta el cambio en lote
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: El cambio en lote no afecta otras señales
- **WHEN** el dueño cambia la audiencia de varias entradas de colección
- **THEN** sus favoritos, escuchas, ratings, comentarios y listas de esos álbumes quedan
  intactos

### Requirement: Acción de colección en la página de álbum
El sistema SHALL ofrecer en la página de álbum un único punto de entrada autenticado para
declarar interés de colección sobre el álbum, que SHALL ofrecer primero una elección entre **"La
tengo"** y **"La quiero"** en vez de dos acciones separadas. Eligiendo "La tengo" el sistema SHALL
comportarse como hasta ahora: agregar el álbum a la colección eligiendo formato y, opcionalmente,
atributos y nota. Eligiendo "La quiero" el sistema SHALL delegar en la capability
`collection-wishlist` para agregar una o varias entradas de deseo. La página SHALL mostrar al
usuario autenticado, por separado, las entradas propias de colección y las entradas propias de
deseo que ya tiene para ese álbum, con la posibilidad de quitar cada una. La acción SHALL tener
estados de carga, éxito, error y sesión requerida, y SHALL NOT bloquear la carga del contenido
musical.

#### Scenario: Acción sin sesión
- **WHEN** un visitante no autenticado pulsa la acción de colección en una página de álbum
- **THEN** se le solicita iniciar sesión y no se crea ninguna entrada

#### Scenario: Elegir "La tengo"
- **WHEN** un usuario autenticado elige "La tengo", indica un formato y confirma
- **THEN** se crea una entrada de colección y la página muestra la copia agregada con
  confirmación accesible

#### Scenario: Elegir "La quiero"
- **WHEN** un usuario autenticado elige "La quiero" y confirma una o varias variantes deseadas
- **THEN** se crean las entradas de deseo correspondientes y la página las muestra con
  confirmación accesible

#### Scenario: Ver y quitar copias y deseos propios del álbum
- **WHEN** un usuario autenticado con entradas de colección y de deseo para ese álbum abre la
  página
- **THEN** ve ambos listados por separado y puede quitar cualquier entrada de cualquiera de los
  dos desde ahí

### Requirement: Independencia de la señal de colección
El sistema SHALL tratar la entrada de colección como una señal independiente: agregarla,
editarla o quitarla SHALL NOT crear, modificar ni eliminar favoritos, escuchas, ratings,
comentarios ni listas del mismo álbum, y SHALL NOT derivar formato ni atributos del catálogo.

#### Scenario: Agregar a la colección no afecta otras señales
- **WHEN** un usuario agrega un álbum a su colección
- **THEN** sus favoritos, escuchas, ratings, comentarios y listas de ese álbum quedan intactos

### Requirement: Participación anónima en el conteo agregado

Las entradas de colección SHALL contar, como personas distintas y con cualquier
audiencia, en el conteo agregado "lo coleccionan" del bloque de comunidad del álbum
(capacidad `album-community-stats`), con el umbral mínimo de esa capacidad. El conteo
SHALL NOT revelar la identidad de ninguna persona ni alterar la visibilidad de las
entradas individuales, que sigue rigiéndose por su audiencia.

#### Scenario: Entrada privada en el total

- **WHEN** una persona tiene un álbum en su colección con audiencia privada
- **THEN** cuenta en "lo coleccionan" del álbum y su entrada sigue sin ser visible para
  otros en su perfil

### Requirement: Altas de colección en el feed de seguidos
Agregar un disco a la colección física SHALL generar una entrada en el feed de actividad de los
seguidores (capability `activity-feed`) solo cuando la audiencia de la entrada es `followers` o
`public`, con el álbum, su artista, la carátula y el formato, sin la nota. Cambiar la audiencia
de una entrada a `private` SHALL retirarla del feed; editar formato, atributos o nota NO SHALL
generar una entrada nueva.

#### Scenario: Alta visible en el feed
- **WHEN** una persona agrega un CD a su colección con audiencia `public`
- **THEN** quienes la siguen ven en su feed una entrada "sumó a su colección · CD" con el álbum

#### Scenario: Alta privada fuera del feed
- **WHEN** una persona agrega un disco a su colección con audiencia `private`
- **THEN** esa alta no aparece en el feed de nadie

### Requirement: Página de la colección propia
La página `/me/collection` SHALL usar un ancho amplio (el mismo que Valoraciones) y el encabezado
alineado a la izquierda de las demás páginas propias de biblioteca, con una línea de descripción y la acción **"Añadir copia"**, que
abre el diálogo de acciones rápidas en la acción Colección. La página SHALL mostrar, sin pestañas,
las copias del dueño y debajo la sección "En tu búsqueda"; las cifras de ambas SHALL actualizarse al
quitar, deshacer, agregar o conseguir. La barra SHALL tener dos filas: los formatos con "Busco N", y
el buscador con "Filtros", la vista y "Seleccionar". En todos los anchos, los filtros de edición,
agrupación y orden SHALL quedar detrás de "Filtros", que indica cuántos hay activos; en Lomos, la
agrupación y el orden SHALL NOT ofrecerse ni contarse, y el panel SHALL decir cómo están ordenados. El formato, la
edición y la agrupación SHALL afectar solo a las copias; en modo selección la sección "En tu
búsqueda" SHALL ocultarse. La página SHALL mostrar un solo aviso de "Deshacer" a la vez. Un enlace
anterior con `tab=wanted` SHALL abrir la página en esa sección. Los filtros activos
(búsqueda, formato, atributo, orden y agrupación) SHALL escribirse en la URL
cuando difieren del valor por defecto, sin recargar la página, de modo que una recarga o un
enlace copiado muestren la misma selección. Con puntero grueso, los controles de cada entrada,
los formatos, el conmutador de modo y la barra de selección SHALL medir al menos 44 px de alto.
En modo selección, tocar una copia SHALL marcarla o desmarcarla (sin abrir el álbum)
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

#### Scenario: Filtros en Lomos
- **WHEN** el dueño tiene orden alfabético y un atributo filtrado, y pasa a Lomos
- **THEN** "Filtros" indica 1, el panel ofrece solo la edición y explica el orden, y al volver a
  Vitrina recupera el orden alfabético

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

### Requirement: La copia como objeto físico
En el modo Vitrina, el sistema SHALL dibujar cada copia con la forma de su formato, apoyada en una
repisa y alineada por la base:

- `vinyl`: funda cuadrada con el disco asomado por el costado;
- `cd`: caja con el lomo a la izquierda de la carátula, más chica que la funda de un vinilo;
- `cassette`: caja vertical con la carátula arriba;
- `other`: funda cuadrada sin disco.

Un vinilo con `colored-vinyl` SHALL mostrar el disco en un tono fijo distinto del disco común, sin
presentarlo como el color real de la copia, y uno con `picture-disc` SHALL mostrar la carátula en
el disco. La edición SHALL mostrarse como una pegatina sobre el objeto, con el primer atributo
compatible con el formato y "+N" si hay más. El formato SHALL figurar además como texto al pie: la
forma SHALL NOT ser la única manera de conocerlo. El dibujo SHALL quedar oculto a lectores de
pantalla. Con preferencia de movimiento reducido, el objeto SHALL NOT animarse.

#### Scenario: Vinilo y CD se distinguen por la forma
- **WHEN** la colección tiene un vinilo y un CD del mismo álbum
- **THEN** el vinilo muestra la funda con el disco asomado y el CD una caja con lomo, más chica, y
  los dos se apoyan en la misma repisa

#### Scenario: Pegatina de edición
- **WHEN** una copia tiene los atributos `limited-edition` y `numbered`
- **THEN** su objeto lleva la pegatina "Edición limitada +1"

#### Scenario: Copia sin atributos
- **WHEN** una copia no tiene atributos de edición
- **THEN** su objeto no lleva pegatina

#### Scenario: Vinilo de color
- **WHEN** una copia en vinilo tiene `colored-vinyl`
- **THEN** el disco asomado se ve distinto del disco común y la pegatina dice "Vinilo de color"

### Requirement: Ficha de la copia
En Vitrina y en Lomos, activar una copia SHALL abrir una hoja lateral con el objeto en
grande, el título, el artista y el año, el formato, todos los atributos de edición, la nota si la
tiene y la fecha de alta. Para el dueño SHALL mostrar además la audiencia, la acción "Editar
copia", que reemplaza la ficha por la hoja de edición, y el menú `⋯` de la copia. La ficha SHALL ofrecer "Ver álbum", y el
título al pie del objeto en la Vitrina SHALL seguir enlazando al álbum. Al cerrarse, el foco SHALL volver al
objeto o al lomo que la abrió. La ficha SHALL NOT viajar en la URL.

#### Scenario: Ver una copia completa
- **WHEN** el dueño activa una copia en CD con la nota "Portada con OBI"
- **THEN** la ficha muestra el formato, la edición, la nota, la fecha de alta y la audiencia

#### Scenario: De la ficha a la edición
- **WHEN** el dueño pulsa "Editar copia" en la ficha
- **THEN** la ficha se cierra y se abre la hoja de edición de esa copia

#### Scenario: Cerrar la ficha
- **WHEN** la persona cierra la ficha con Escape
- **THEN** el foco vuelve al objeto o al lomo de esa copia

#### Scenario: Ir al álbum desde el título
- **WHEN** la persona activa el título al pie del objeto
- **THEN** navega a la página del álbum sin abrir la ficha

### Requirement: Aviso de edición incoherente
En el modo Vitrina y en la ficha, una copia propia con un atributo que no corresponde a su formato
SHALL mostrar "Revisar edición" ("Revisar" al pie en pantallas angostas), y la ficha SHALL nombrar el atributo en conflicto. Ese atributo
SHALL NOT usarse en la pegatina. En la colección ajena SHALL NOT mostrarse el aviso ni el atributo
incoherente en el objeto ni en la ficha.

#### Scenario: CD con un atributo de vinilo
- **WHEN** el dueño ve en la Vitrina un CD heredado con `colored-vinyl`
- **THEN** el pie dice "Revisar edición" y el objeto no lleva la pegatina "Vinilo de color"

#### Scenario: La misma copia vista por otra persona
- **WHEN** un visitante ve ese CD en la colección ajena
- **THEN** no ve el aviso ni el atributo incoherente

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

### Requirement: Copias de canto
En el modo Lomos, el sistema SHALL mostrar cada copia como un lomo sobre una repisa por formato, en el
orden vinilo, CD, casete y otro, y dentro de cada repisa por artista, año y título sobre la colección
completa, no solo sobre lo cargado. Cada repisa SHALL llevar el nombre del formato y su total con los
filtros activos. El alto y el grosor SHALL depender del formato. El lomo SHALL llevar el título y el
artista en vertical; si no caben, SHALL cortarse, y el nombre accesible SHALL conservar título,
artista, año y formato completos. El formato SHALL NOT conocerse solo por la forma. Con puntero grueso
el lomo SHALL medir al menos 44 px de ancho. Con movimiento reducido, el lomo SHALL NOT animarse. Para
el dueño, una copia privada SHALL llevar un candado. En modo selección, tocar un lomo SHALL marcarlo, y
la marca SHALL comunicarse también a lectores de pantalla.

#### Scenario: Ordenados como en casa
- **WHEN** el dueño tiene 4 vinilos y 60 CD y abre Lomos
- **THEN** ve una repisa "Vinilo 4" y debajo otra "CD 60", cada una ordenada por artista y año, aunque
  aún no haya cargado todos los CD

#### Scenario: Abrir un lomo
- **WHEN** la persona activa el lomo de "Tooth and Nail"
- **THEN** se abre la ficha de esa copia y, al cerrarla, el foco vuelve al lomo

#### Scenario: Título largo
- **WHEN** el título y el artista no caben en el alto del lomo
- **THEN** el texto se corta y un lector de pantalla anuncia el título, el artista, el año y el formato completos

#### Scenario: Filtrar por formato en Lomos
- **WHEN** el dueño elige el formato CD
- **THEN** ve solo la repisa de CD

#### Scenario: Marcar un lomo
- **WHEN** el dueño está en modo selección y toca un lomo
- **THEN** el lomo queda marcado a la vista y como presionado para un lector de pantalla, sin abrir la ficha

### Requirement: Color del lomo
El color de un lomo SHALL salir de la carátula vigente del álbum: el que más superficie ocupa, incluidos
negros, blancos y grises, ajustado lo necesario para que el texto alcance un contraste de 4,5:1. SHALL
calcularse una vez por carátula, fuera de la respuesta, y guardarse. Un álbum sin carátula, o con el
color aún sin calcular, SHALL mostrar un lomo neutro. Cuando la carátula cambia, el color anterior
SHALL NOT mostrarse; cuando se retira a pedido, SHALL borrarse. Una falla de red SHALL NOT guardar
ningún resultado. El color SHALL NOT presentarse como el color real del disco ni de su lomo.

#### Scenario: Carátula negra
- **WHEN** la carátula de un álbum es casi toda negra con un logo rojo
- **THEN** su lomo es negro, con el texto claro, y se distingue del fondo y de sus vecinos

#### Scenario: Color sin calcular
- **WHEN** se lista una copia cuyo álbum tiene carátula y todavía no tiene color
- **THEN** la respuesta llega sin esperar al cálculo, el lomo es neutro y en una visita posterior
  aparece con color

#### Scenario: La carátula cambió
- **WHEN** el álbum pasa a tener otra carátula
- **THEN** el lomo deja de usar el color anterior hasta que se calcula el nuevo

#### Scenario: Carátula retirada
- **WHEN** la carátula de un álbum se retira a pedido
- **THEN** su color guardado se borra y el lomo queda neutro

