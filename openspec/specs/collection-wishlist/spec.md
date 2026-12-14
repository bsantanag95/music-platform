# collection-wishlist

## Purpose

La wishlist del usuario ("En tu búsqueda"), sin vista pública por `username`: los álbumes que querría conseguir, en una o varias variantes de formato y edición a la vez, con nota libre. Convive con la colección poseída (`physical-collection`) sin competir ni bloquearla. Cubre el alta (desde la página del álbum y desde el menú rápido), la edición y baja de entradas, el listado propio, la independencia entre "la tengo" y "la quiero" y la audiencia por entrada, que solo decide si su alta llega al feed de seguidos.
## Requirements
### Requirement: Agregar una o varias entradas de deseo
El sistema SHALL permitir a un usuario autenticado agregar a su wishlist una o varias entradas
de deseo sobre un álbum (`release_group`) válido en una sola operación (entre 1 y 10 variantes
por operación). Cada variante SHALL registrar un formato opcional (ausente significa "cualquier
formato"), cero o más atributos de edición y una nota libre opcional. La operación SHALL crear
siempre entradas nuevas: no es un toggle idempotente. Si cualquiera de las variantes del lote
falla su validación, el sistema SHALL NOT crear ninguna de las entradas del lote.

#### Scenario: Agregar una sola variante deseada
- **WHEN** un usuario autenticado agrega a su wishlist un álbum válido indicando un formato
- **THEN** el sistema crea una entrada nueva y la refleja en su listado propio

#### Scenario: Agregar varias variantes en una operación
- **WHEN** un usuario autenticado agrega a su wishlist el mismo álbum con dos variantes —por
  ejemplo vinilo con atributo `deluxe-edition` y CD con atributo `remaster`— en una sola
  operación
- **THEN** el sistema crea dos entradas independientes para ese álbum

#### Scenario: Variante sin formato específico
- **WHEN** un usuario autenticado agrega una variante sin indicar formato
- **THEN** la entrada se crea sin formato, representando "cualquier formato"

#### Scenario: Una variante inválida invalida todo el lote
- **WHEN** el lote incluye una variante con un atributo fuera del vocabulario cerrado junto a
  otras variantes válidas
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ninguna entrada del lote

#### Scenario: Álbum inexistente
- **WHEN** el usuario intenta agregar entradas de deseo cuyo `releaseGroupId` no existe
- **THEN** la API responde `404` con código `ALBUM_NOT_FOUND` y no crea ninguna entrada

#### Scenario: Objetivo que no es un álbum
- **WHEN** la request apunta a un id que no corresponde a un `release_group`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ninguna entrada

#### Scenario: Lote fuera de rango
- **WHEN** el lote llega vacío o con más de 10 variantes
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ninguna entrada

#### Scenario: Sesión requerida
- **WHEN** una request sin sesión intenta agregar una entrada de deseo
- **THEN** la API responde `401` con código `AUTH_REQUIRED` y no modifica ninguna wishlist

### Requirement: Formato y atributos de la entrada de deseo
El sistema SHALL permitir que el formato de una entrada de deseo sea uno de `vinyl`, `cd`,
`cassette`, `other`, o esté ausente. El sistema SHALL rechazar cualquier valor de formato fuera
de ese conjunto cerrado. El sistema SHALL permitir asociar cero o más atributos del mismo
vocabulario cerrado usado por la colección física (`src/services/collection/vocabulary.ts`), y
SHALL rechazar valores fuera de ese vocabulario e ignorar duplicados dentro de la misma entrada.

Con un formato distinto de `vinyl`, el sistema SHALL rechazar los atributos exclusivos de vinilo
(`colored-vinyl`, `picture-disc`, `180g`, `gatefold`); sin formato los admite todos. Cuando una
edición cambia solo el formato a uno que no es vinilo, el sistema SHALL quitar esos atributos.

#### Scenario: Formato válido
- **WHEN** el usuario agrega una entrada de deseo con formato `vinyl`
- **THEN** la entrada se crea con ese formato

#### Scenario: Formato fuera del conjunto
- **WHEN** el usuario agrega una entrada de deseo con un formato que no pertenece al conjunto
  cerrado
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

#### Scenario: Atributos válidos
- **WHEN** el usuario agrega una entrada de deseo con atributos `limited-edition` y
  `colored-vinyl`
- **THEN** la entrada se crea con esos dos atributos

#### Scenario: Atributo fuera del vocabulario
- **WHEN** el usuario agrega una entrada de deseo con un atributo que no pertenece al vocabulario
  cerrado
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

#### Scenario: Atributos duplicados
- **WHEN** el usuario envía el mismo atributo dos veces en una variante
- **THEN** la entrada se guarda con ese atributo una sola vez

#### Scenario: Atributo de vinilo con otro formato
- **WHEN** el usuario agrega una entrada de deseo con formato `cassette` y el atributo `180g`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea ninguna variante del lote

#### Scenario: Atributo de vinilo sin formato
- **WHEN** el usuario agrega una entrada de deseo sin formato y con el atributo `colored-vinyl`
- **THEN** la entrada se crea con ese atributo

### Requirement: Nota libre de la entrada de deseo
El sistema SHALL permitir una nota libre opcional por entrada de deseo, de hasta 140 caracteres.
El sistema SHALL NOT interpretar, validar contra catálogo ni sugerir contenido para la nota.

#### Scenario: Nota dentro del límite
- **WHEN** el usuario agrega una entrada de deseo con una nota de 140 caracteres o menos
- **THEN** la entrada se crea con esa nota

#### Scenario: Nota que excede el límite
- **WHEN** el usuario agrega una entrada de deseo con una nota de más de 140 caracteres
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no crea la entrada

### Requirement: Alta rápida desde el menú de álbum
El sistema SHALL ofrecer, en el menú "···" de una ficha de álbum, una acción "Lo quiero" que crea
una entrada de deseo sin formato ni atributos con una sola confirmación, sin abrir ningún
formulario.

#### Scenario: Alta rápida desde el menú de la ficha
- **WHEN** un usuario autenticado elige "Lo quiero" en el menú "···" de una ficha de álbum
- **THEN** el sistema crea una entrada de deseo sin formato para ese álbum y confirma la acción
  sin navegar fuera de la página actual

#### Scenario: Alta rápida sin sesión
- **WHEN** un visitante no autenticado elige "Lo quiero" en el menú "···" de una ficha de álbum
- **THEN** se le solicita iniciar sesión y no se crea ninguna entrada

### Requirement: Múltiples entradas de deseo por álbum
El sistema SHALL permitir a un usuario tener varias entradas de deseo para el mismo álbum, con
el mismo o distinto formato. El sistema SHALL NOT deduplicar ni bloquear una entrada nueva por
coincidir álbum y formato con otra existente de deseo.

#### Scenario: Mismo álbum en dos variantes
- **WHEN** el usuario agrega el mismo álbum como deseo en `vinyl` y luego en `cd`
- **THEN** la wishlist muestra dos entradas independientes para ese álbum

### Requirement: Independencia entre colección poseída y wishlist
El sistema SHALL tratar la colección física (`collection_entry`) y la wishlist (`wanted_entry`)
como señales independientes: tener un álbum en la colección SHALL NOT impedir agregarlo a la
wishlist, y tenerlo en la wishlist SHALL NOT impedir agregarlo a la colección. Ninguna de las dos
operaciones SHALL eliminar ni modificar entradas de la otra.

#### Scenario: Agregar a la wishlist un álbum que ya se tiene
- **WHEN** un usuario con una entrada de colección para un álbum agrega ese mismo álbum a su
  wishlist
- **THEN** la entrada de deseo se crea con normalidad y la entrada de colección existente queda
  intacta

#### Scenario: Agregar a la colección un álbum que ya se desea
- **WHEN** un usuario con una entrada de deseo para un álbum agrega ese mismo álbum a su
  colección
- **THEN** la entrada de colección se crea con normalidad y la entrada de deseo existente queda
  intacta

### Requirement: Editar y quitar una entrada de deseo propia
El sistema SHALL permitir al dueño de una entrada de deseo editar su formato, sus atributos y su
nota desde el listado propio (sección "En tu búsqueda" de `/me/collection`), y eliminarla por su
identificador desde la página de álbum y desde ese mismo listado. En el listado propio, cada
entrada SHALL ofrecer el mismo menú `⋯` que una copia ("Editar…", audiencias y
"Quitar"), y la edición SHALL abrirse en la misma hoja lateral. La edición SHALL aceptar
`format: null` para volver a "cualquier formato". Editar o quitar una entrada que no existe o que
no pertenece al usuario SHALL responder `404` sin revelar su existencia. Tras quitar desde el
listado propio, la superficie SHALL ofrecer "Deshacer" durante unos segundos, que vuelve a crear
la variante con el mismo álbum, formato, atributos, nota y audiencia; si quitar falla, el error
SHALL mostrarse junto a esa entrada.

#### Scenario: Editar el formato y los atributos de una entrada propia
- **WHEN** el dueño de una entrada de deseo cambia su formato y sus atributos desde la sección
  "En tu búsqueda"
- **THEN** la entrada queda actualizada con los nuevos valores y la superficie refleja el cambio

#### Scenario: Volver una entrada a "cualquier formato"
- **WHEN** el dueño edita una entrada que tenía un formato específico y elige "Cualquier formato"
- **THEN** la entrada queda sin formato

#### Scenario: Editar una entrada ajena o inexistente
- **WHEN** un usuario intenta editar una entrada de deseo que no es suya o no existe
- **THEN** la API responde `404` con código `WANTED_ENTRY_NOT_FOUND` y no modifica nada

#### Scenario: Quitar una entrada de deseo propia
- **WHEN** el dueño elimina una entrada de deseo propia por su identificador
- **THEN** la entrada se elimina y desaparece de su wishlist

#### Scenario: Quitar una entrada ajena o inexistente
- **WHEN** un usuario intenta eliminar una entrada de deseo que no es suya o no existe
- **THEN** la API responde `404` con código `WANTED_ENTRY_NOT_FOUND` y no elimina nada

#### Scenario: Sesión requerida para editar o quitar
- **WHEN** una request sin sesión intenta editar o quitar una entrada de deseo
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Deshacer un quitado en la pestaña Busco
- **WHEN** el dueño quita una variante desde "En tu búsqueda" y pulsa "Deshacer"
- **THEN** la variante vuelve con el mismo álbum, formato, atributos, nota y audiencia

### Requirement: Listado propio de la wishlist
El sistema SHALL permitir al usuario autenticado ver su wishlist completa, paginada, ordenada por
recencia por defecto, mostrando por entrada el álbum (con su carátula cuando exista), su artista,
el formato (o "cualquier formato" cuando esté ausente), los atributos y la nota. El sistema SHALL
aceptar búsqueda por texto (`q`) sobre el título del álbum y el nombre del artista acreditado, y orden (`sort`) entre recencia (default) y
alfabético por título. La respuesta SHALL incluir el total de entradas del usuario sin filtros
(`total`), que la página muestra en "Busco N". La wishlist SHALL NOT tener ninguna
vista pública ni de terceros por `username`: solo el dueño puede listarla. Su única exposición
individual fuera del listado propio es el feed de actividad de seguidos, según la audiencia de
cada entrada (ver "Audiencia de la entrada de deseo"). El listado propio SHALL mostrar la
audiencia de cada entrada.

#### Scenario: Ver la wishlist propia
- **WHEN** un usuario autenticado abre su colección
- **THEN** ve sus entradas de deseo paginadas, con la carátula del álbum cuando está disponible

#### Scenario: Buscar por título de álbum
- **WHEN** el usuario busca un título en su wishlist
- **THEN** ve únicamente las entradas cuyo álbum coincide parcialmente con ese texto

#### Scenario: Wishlist vacía
- **WHEN** un usuario sin entradas de deseo abre su colección
- **THEN** la sección muestra un estado vacío localizado y no un error técnico

#### Scenario: Sesión requerida para listar
- **WHEN** una request sin sesión pide el listado propio de la wishlist
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Sin superficie pública
- **WHEN** un visitante intenta consultar la wishlist de otro usuario por su `username`
- **THEN** el sistema no ofrece ninguna ruta ni endpoint para esa consulta

#### Scenario: Total en la pestaña
- **WHEN** el usuario tiene 6 entradas de deseo y busca un título que deja 1
- **THEN** la respuesta trae `total: 6` y la fila de formatos sigue diciendo "Busco 6"

### Requirement: Rótulo "En tu búsqueda"

En toda la interfaz la wishlist física SHALL rotularse **"En tu búsqueda"** para el estado
propio y **"lo buscan"** para el agregado de la comunidad, y SHALL NOT usar el verbo
"querer" ("Lo quiero"), para no confundirse con la señal Pendiente (want-to-listen).

#### Scenario: Estado propio

- **WHEN** un usuario tiene un álbum en su wishlist y abre la página del álbum
- **THEN** el panel "Tu relación" muestra "En tu búsqueda"

### Requirement: Participación anónima en el conteo agregado

Las entradas de la wishlist SHALL contar, como personas distintas, en el conteo agregado
"lo buscan" del bloque de comunidad del álbum (capacidad `album-community-stats`), con el
umbral mínimo de esa capacidad. Ese conteo SHALL NOT revelar la identidad de ninguna persona y SHALL contar
todas las entradas, con independencia de su audiencia. Fuera de ese conteo y del listado propio,
la wishlist solo SHALL exponerse en el feed de actividad, entrada por entrada, según su
audiencia.

#### Scenario: Wishlist privada en el total

- **WHEN** 12 personas tienen un álbum en su wishlist
- **THEN** el bloque de comunidad muestra "12 lo buscan" y ninguna superficie permite ver
  quiénes son

### Requirement: Audiencia de la entrada de deseo
Cada entrada de deseo SHALL tener una audiencia entre `private`, `followers` y `public`. Al
crear entradas, el lote SHALL aceptar una audiencia única para todas sus variantes, resuelta con
la precedencia de `default-audience` (explícita, preferencia del usuario, default del tipo
`followers`); el alta rápida del menú del álbum, sin formulario, SHALL usar esa misma
resolución. El dueño SHALL poder cambiar la audiencia de una entrada desde la sección "En tu búsqueda"
de `/me/collection`. Las entradas creadas antes de esta capacidad SHALL quedar `private`. Una
audiencia fuera del vocabulario SHALL responder `400` con código `VALIDATION_ERROR`. La acción
"Aplicar a lo existente" de `default-audience` SHALL NOT modificar la audiencia de la wishlist.

#### Scenario: Las entradas existentes quedan privadas
- **WHEN** se despliega esta capacidad sobre una base con entradas de deseo
- **THEN** todas las entradas existentes tienen audiencia `private` y ninguna aparece en el feed

#### Scenario: Alta con audiencia elegida
- **WHEN** un usuario agrega dos variantes de un álbum a su wishlist eligiendo `public`
- **THEN** ambas entradas nacen `public`

#### Scenario: Alta rápida sin audiencia explícita
- **WHEN** un usuario sin audiencia por defecto usa el alta rápida "Lo busco"
- **THEN** la entrada nace `followers`

#### Scenario: Cambiar la audiencia desde el listado propio
- **WHEN** el dueño cambia una entrada de `followers` a `private` en "En tu búsqueda"
- **THEN** la entrada queda `private` y deja de aparecer en el feed de sus seguidores

#### Scenario: Audiencia inválida
- **WHEN** una petición de alta o edición envía una audiencia fuera de `private`, `followers` y
  `public`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no modifica nada

### Requirement: Pasar una variante a la colección ("Lo conseguí")
En la sección "En tu búsqueda", el dueño SHALL poder indicar que consiguió una variante. Esta acción
explícita SHALL crear una copia en la colección con el formato, los atributos que apliquen a ese
formato y la nota de la variante —con la audiencia por defecto del dueño para la colección— y
SHALL quitar la variante de la búsqueda. Si la variante no tiene formato, la superficie SHALL
pedir el formato antes de crear la copia (en la Vitrina, en la ficha; en las otras vistas, en la
fila). La copia nueva SHALL aparecer entre las copias de la misma página, si los filtros la admiten. Si la variante no se puede quitar, la copia recién
creada SHALL borrarse y la superficie SHALL avisar. La superficie SHALL ofrecer "Deshacer", que
quita la copia y vuelve a crear la variante. Fuera de esta acción, la colección y la búsqueda
siguen siendo señales independientes.

#### Scenario: Conseguir una variante con formato
- **WHEN** el dueño pulsa "Lo conseguí" en una variante en vinilo con "Edición limitada"
- **THEN** su colección suma una copia en vinilo con "Edición limitada" y la variante deja la
  búsqueda

#### Scenario: Conseguir una variante sin formato
- **WHEN** el dueño pulsa "Lo conseguí" en una variante en "cualquier formato"
- **THEN** la superficie le pide elegir vinilo, CD, cassette u otro y, al elegir, crea la copia en ese
  formato

#### Scenario: Falla al quitar la variante
- **WHEN** la copia se crea pero la variante no se puede quitar
- **THEN** la copia recién creada se borra, la variante sigue en la búsqueda y la superficie avisa del
  error junto a ella

#### Scenario: Deshacer "Lo conseguí"
- **WHEN** el dueño pulsa "Deshacer" tras "Lo conseguí"
- **THEN** la copia deja la colección y la variante vuelve a la búsqueda

### Requirement: Copias que ya se tienen
El listado propio de la wishlist SHALL indicar, por entrada, las copias del mismo álbum que el
dueño ya tiene en su colección (formato y atributos), y la sección "En tu búsqueda" SHALL mostrarlo como
"Ya tienes" junto a la entrada.

#### Scenario: Álbum ya en la colección
- **WHEN** el dueño busca otra edición de un álbum que ya tiene en CD remasterizado
- **THEN** la entrada dice "Ya tienes: CD · Remasterizada"

#### Scenario: Álbum que no se tiene
- **WHEN** el dueño busca un álbum que no está en su colección
- **THEN** la entrada no muestra "Ya tienes"

### Requirement: Sección "En tu búsqueda"
Las entradas de deseo SHALL mostrarse en `/me/collection`, debajo de las copias, en una sección "En
tu búsqueda" con su total (sin la cifra mientras hay un texto buscado, porque la lista es parcial). La sección SHALL seguir el texto del buscador común y el orden
alfabético; con cualquier otro orden SHALL usar la recencia. SHALL paginarse por separado de las
copias. Si no hay entradas, SHALL quedar en una línea que explica cómo agregarlas; con una
búsqueda activa sin coincidencias, SHALL ocultarse. La colección ajena SHALL NOT mostrar la
sección ni su cifra.

#### Scenario: Buscar afecta a las dos listas
- **WHEN** el dueño escribe "dokken" en el buscador
- **THEN** la sección muestra solo lo que busca de Dokken

#### Scenario: Orden que no aplica
- **WHEN** el dueño ordena su colección por formato
- **THEN** lo buscado se muestra por recencia

#### Scenario: Sin rastro en la colección ajena
- **WHEN** un visitante abre la colección de una persona que busca 6 álbumes
- **THEN** no ve la sección, la cifra ni la respuesta del buscador

### Requirement: Lo buscado como silueta
En Vitrina y en Lomos, cada entrada de deseo SHALL dibujarse como la silueta de su formato: la misma
forma que una copia, en línea discontinua, con la carátula atenuada, y sin apoyarse en la repisa.
"Cualquier formato" SHALL usar una funda neutra. Al pie SHALL ir el título (enlace al álbum), el
artista con el año y el formato, o "Ya tienes: …" si hay copias de ese álbum, además de "Lo
conseguí". La silueta SHALL NOT ser la única forma de saber que falta: la sección y el texto lo
dicen. En Lista, las entradas SHALL mostrarse como filas compactas.

#### Scenario: Silueta de un CD
- **WHEN** el dueño busca un álbum en CD
- **THEN** la sección muestra la caja del CD en línea discontinua con la carátula atenuada

#### Scenario: Cambiar a Lista
- **WHEN** el dueño elige Lista
- **THEN** sus copias y lo que busca se muestran como filas

#### Scenario: Lo buscado en Lomos
- **WHEN** el dueño elige Lomos
- **THEN** lo que busca sigue como siluetas bajo las repisas, con "Lo conseguí" a la vista

### Requirement: Ficha de lo buscado
En el modo Vitrina, activar una silueta SHALL abrir una hoja lateral con lo que se busca (formato y
edición), las copias que ya tiene de ese álbum, la nota, la fecha de alta y la audiencia, con las
acciones "Lo conseguí", "Editar" y "Ver álbum". Al cerrarse, el foco SHALL volver a la silueta.

#### Scenario: Ver una búsqueda completa
- **WHEN** el dueño activa la silueta de una variante con la nota "solo la japonesa"
- **THEN** la ficha muestra el formato, la edición, "Ya tienes" si corresponde, la nota y la fecha

#### Scenario: Cerrar la ficha de lo buscado
- **WHEN** el dueño cierra la ficha con Escape
- **THEN** el foco vuelve a la silueta

### Requirement: Búsqueda de lo buscado sin tildes ni signos
La búsqueda por texto del listado propio de la wishlist SHALL usar el mismo criterio que la
colección: sin distinguir mayúsculas, tildes ni signos, y con cada palabra en el título o en el
artista acreditado.

#### Scenario: Texto sin tilde en lo buscado
- **WHEN** el dueño busca "beyonce" y tiene en su búsqueda un álbum de Beyoncé
- **THEN** la entrada aparece

