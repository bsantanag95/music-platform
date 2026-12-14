# cross-view-navigation

Navegación locale-aware entre las vistas públicas del catálogo, con encabezado global, breadcrumbs y enlaces de créditos.

## Purpose

Definir la navegación transversal de la aplicación: el encabezado global (barra general de
descubrimiento y menú de usuario autenticado), los breadcrumbs de las vistas de catálogo,
los enlaces de créditos y la preservación del locale activo al moverse entre vistas.
## Requirements
### Requirement: Navegación global del catálogo

La aplicación SHALL mostrar un encabezado común en las páginas públicas del catálogo con un
acceso al buscador y un selector de los locales soportados (`es` y `en`).

#### Scenario: Acceso global al buscador

- **WHEN** una persona visita una página de inicio, artista o álbum
- **THEN** el encabezado muestra un enlace al buscador que conserva el locale activo

#### Scenario: Cambio de idioma en una página de álbum

- **WHEN** una persona cambia de `/es/album/<id>` a inglés desde el selector
- **THEN** la aplicación navega a `/en/album/<id>` manteniendo el mismo id de álbum

### Requirement: Breadcrumbs navegables y localizados

Las páginas de artista y álbum SHALL mostrar breadcrumbs con etiquetas localizadas y enlaces
locale-aware hacia el inicio y las entidades cuyo contexto esté disponible.

#### Scenario: Breadcrumb de álbum con artista principal

- **WHEN** el detalle del álbum incluye un artista principal
- **THEN** la página muestra enlaces hacia inicio y `/artist/<artistId>`, además del álbum actual

#### Scenario: Álbum sin artista principal

- **WHEN** el detalle del álbum no tiene un artista principal identificable
- **THEN** la página mantiene el enlace a inicio y muestra el álbum actual sin crear un enlace roto

### Requirement: Créditos destacados navegables

Los créditos de track con rol `featured` SHALL mostrarse como enlaces hacia el perfil del artista
acreditado usando su `artistId` propio y preservando el locale activo.

#### Scenario: Crédito featured con artista válido

- **WHEN** un track contiene un crédito destacado con `artistId` válido
- **THEN** el nombre del crédito aparece enlazado a `/<locale>/artist/<artistId>`

#### Scenario: Track sin créditos destacados

- **WHEN** un track no contiene créditos con rol `featured`
- **THEN** no se muestra una sección de colaboración ni un enlace adicional

### Requirement: Datos de catálogo sin traducción

La navegación SHALL traducir únicamente etiquetas de interfaz, mientras que títulos, nombres de
artistas y nombres de créditos SHALL conservarse tal como los entrega el catálogo.

#### Scenario: Mismo álbum en dos locales

- **WHEN** una persona visita el álbum en español y en inglés
- **THEN** cambian las etiquetas de navegación y permanecen iguales los datos musicales

### Requirement: Header reducido en pantallas de foco

En las pantallas de foco (hoy, `/welcome`) el Header SHALL mostrar solo el logo enlazado a Inicio y el selector de idioma, que conserva la ruta al cambiar de idioma. En el resto de las rutas el Header SHALL conservar su estructura completa.

#### Scenario: Header de una pantalla de foco

- **WHEN** se muestra el Header en `/welcome`, con o sin sesión
- **THEN** contiene el logo y el selector de idioma, y no contiene el buscador, la navegación general, las acciones rápidas ni el menú de usuario

#### Scenario: Header del resto del sitio

- **WHEN** se muestra el Header en cualquier otra ruta
- **THEN** conserva el buscador, la navegación general y la zona de usuario

### Requirement: Estructura del Header con acciones rápidas y notificaciones

Cuando existe sesión, el Header SHALL separar dos zonas: una **barra general** de
navegación de contenido y un **menú de usuario** anclado al nombre visible, cuyo control
SHALL mostrar un indicador de despliegue (cheurón hacia abajo) junto al nombre.

La barra general SHALL contener, en este orden, el enlace a Explorar (cuando el catálogo
editorial esté habilitado), el enlace a la superficie pública de Listas de la comunidad
(`/lists`), el enlace a la superficie pública de actividad de la comunidad (`/activity`),
etiquetado **"Comunidad"**, y el acceso al buscador del catálogo. En escritorio, la marca y
esos enlaces SHALL ir a la izquierda, el buscador SHALL ocupar el centro con el ancho
disponible y la zona de cuenta (o de usuario) SHALL ir a la derecha. El enlace "Listas" de la barra general
SHALL apuntar a la superficie pública `/lists`, distinta de la gestión personal en
`/me/lists`. El enlace "Comunidad" SHALL apuntar a `/activity`, distinta del feed de
seguidos en `/me/feed`. La barra general SHALL NOT mostrar un enlace al descubrimiento de
Caminos (`/caminos`), que se alcanza desde `/lists` (ver `camino-discovery`). La barra
general SHALL NOT mostrar en su nivel superior enlaces a las superficies personales del
usuario (`/me/diary`, `/me/feed`, `/me/favorites`, `/me/lists`, `/me/collection`,
`/me/progress`).

Ninguna etiqueta SHALL nombrar con la misma palabra una superficie pública de la barra
general y una superficie personal distinta del menú de usuario, salvo "Listas", cuyo
título de grupo en el menú ("Tu música") las distingue.

La zona de usuario SHALL incluir además un control **"Añadir"** —solo cuando hay sesión—
ubicado **junto al menú de usuario** (a su izquierda, después del selector de idioma) y NO en
la barra general. El control **no es un enlace de navegación** sino el disparador del diálogo
de acciones rápidas (ver `header-quick-actions`): registrar una escucha, valorar, marcar un
favorito, dejar algo Pendiente, agregar a una lista y crear una lista, eligiendo el objetivo
con el buscador del catálogo. El control SHALL presentarse como acción (no como enlace de
texto plano). La barra general queda para lo que el sitio ofrece a cualquiera; la escritura
de datos propios vive en la zona de usuario.

Con sesión, la zona de usuario SHALL incluir también el control de **notificaciones** (ver
`notifications`), ubicado entre el control "Añadir" y el menú de usuario en escritorio. Por
debajo del punto de corte `lg`, el control de notificaciones SHALL quedar en la fila superior,
junto al botón del panel colapsado, y no dentro del panel.

En escritorio el menú de usuario SHALL desplegarse al posar el cursor sobre el control, tras
una breve intención de apertura (del orden de 120 ms) para que pasar de largo hacia la campana
no lo abra, y SHALL replegarse cuando el cursor abandona el conjunto de control y menú, tras
un margen breve (del orden de 400 ms) que se cancela si el cursor vuelve. El menú SHALL quedar
**fijado** —y entonces SHALL NOT replegarse por la salida del cursor, solo con clic fuera,
`Escape`, el control o al navegar— cuando se abrió con un clic o cuando el usuario lo desplazó
o pulsó dentro de él; un clic sobre el control con el menú ya desplegado por el cursor SHALL
fijarlo en vez de cerrarlo.

En escritorio el menú SHALL presentarse como un **panel de dos columnas** (dirección «B · Dos
columnas», mockups en `mockups/user-menu-2026-12/`) de una altura que no requiera
desplazamiento en una pantalla de 768 px de alto: una **cabecera de identidad** con avatar,
nombre visible y `@usuario`, y un acceso "Ver perfil" a `/users/{username}` (que sustituye al
ítem suelto "Perfil"); a la izquierda el grupo titulado **"Tu música"** con Diario,
Valoraciones, Favoritos, Pendientes, Colección física, Conciertos, Listas, Juegos (`/me/games`) y Progreso
(`/me/progress`); a la derecha el grupo titulado **"Social"** con Actividad (el feed de
seguidos, `/me/feed`), Artistas seguidos, Seguidores, Seguidos y Solicitudes, seguido de las
herramientas de rol y, al pie de esa columna, Ajustes y el cierre de sesión. Cada acceso SHALL
llevar un ícono decorativo (oculto a lectores de pantalla) junto a su etiqueta, y el acceso a
la página en la que está el usuario SHALL marcarse con `aria-current="page"` y un estado
visual distinto. El control SHALL seguir el patrón de **revelación** (`aria-expanded` y
`aria-controls`, sin `aria-haspopup`), porque lo que despliega es navegación y no un menú de
comandos. Los títulos de
grupo SHALL mostrarse como rótulos no interactivos y SHALL NOT ser enlaces. Ninguna
etiqueta de acceso del menú SHALL llevar posesivo ("Mi", "Mis"): la pertenencia la dan los
títulos de grupo. El menú SHALL NOT mostrar un indicador numérico junto al acceso a solicitudes: las
solicitudes pendientes se avisan en el control de notificaciones.

El feed de actividad (`/me/feed`) SHALL alcanzarse desde el menú de usuario, con la
etiqueta "Actividad", y SHALL NOT ocupar un lugar en la barra general.

Sin depender del cursor, el menú de usuario SHALL ser operable: su control SHALL alternar el
menú al activarse (soporte táctil y de teclado), el menú SHALL cerrarse con `Escape`
devolviendo el foco al control, y el control SHALL exponer su estado mediante
`aria-expanded` y `aria-controls`. El menú SHALL cerrarse al navegar a una ruta nueva.

Los accesos a herramientas de rol (Moderación, para quien tenga permisos de moderación, y
Administración, para quien tenga permiso de autoría editorial) SHALL mostrarse solo a
quienes tengan ese permiso, dentro del menú de usuario y del bloque de usuario del panel
colapsado, en un grupo propio antes de los ajustes, y SHALL NOT ocupar un lugar en la barra
general.

En viewports por debajo del punto de corte `lg`, el Header SHALL colapsar en un panel único
que conserve la misma división: un bloque de barra general (Explorar, Listas y Comunidad; la
búsqueda se abre desde su propio control en la barra, ver `header-search`) y un bloque de usuario que empieza por el control "Añadir" y sigue con los mismos
accesos, íconos, marca de página actual y títulos de grupo del menú, en una sola columna, el
selector de locale y el cierre de sesión.

#### Scenario: Barra general sin superficies personales

- **WHEN** un usuario con sesión abre cualquier página con el Header en un viewport de
  escritorio
- **THEN** la barra general muestra el buscador, si el catálogo editorial está habilitado el
  enlace a Explorar, el enlace a `/lists` y el enlace "Comunidad" a `/activity`
- **AND** no muestra enlaces de nivel superior a diario, feed, favoritos, `/me/lists`,
  colección ni progreso
- **AND** no muestra un enlace a `/caminos`
- **AND** no muestra el control "Añadir", que vive en la zona de usuario

#### Scenario: El enlace de Listas apunta a la superficie pública

- **WHEN** el usuario activa el enlace "Listas" de la barra general
- **THEN** llega a `/lists` (descubrimiento de listas de la comunidad) y no a `/me/lists`
  (gestión de sus propias listas)

#### Scenario: El enlace de Actividad apunta a la superficie pública

- **WHEN** el usuario activa el enlace "Comunidad" de la barra general
- **THEN** llega a `/activity` (actividad de la comunidad) y no a `/me/feed` (su feed de
  seguidos)

#### Scenario: El control "Añadir" solo con sesión

- **WHEN** se renderiza el Header sin sesión
- **THEN** la zona de usuario no muestra el control "Añadir"
- **AND** con sesión, la zona de usuario sí lo muestra

#### Scenario: El control "Añadir" va junto al menú de usuario

- **WHEN** un usuario con sesión abre una página con el Header en un viewport de escritorio
- **THEN** en la zona de usuario el orden es selector de idioma, control "Añadir", control de
  notificaciones y menú de usuario

#### Scenario: El control "Añadir" abre el diálogo de acciones rápidas

- **WHEN** un usuario con sesión activa el control "Añadir"
- **THEN** se abre el diálogo de acciones rápidas con la acción "Escucha" seleccionada, sin
  navegar a otra ruta

#### Scenario: El menú de usuario agrupa las superficies personales

- **WHEN** el usuario abre en escritorio el menú anclado a su nombre visible
- **THEN** ve una cabecera con su avatar, nombre, `@usuario` y el acceso "Ver perfil" a
  `/users/{username}`, sin un ítem suelto "Perfil"
- **AND** en la columna izquierda, el rótulo "Tu música" seguido de Diario, Valoraciones,
  Favoritos, Pendientes, Colección física, Conciertos, Listas, Juegos (`/me/games`) y Progreso
- **AND** en la columna derecha, el rótulo "Social" seguido de Actividad, Artistas seguidos,
  Seguidores, Seguidos y Solicitudes, y al pie Ajustes y Cerrar sesión

#### Scenario: El menú cabe sin desplazarse

- **WHEN** un usuario con sesión y todos los permisos de rol abre el menú en una pantalla de
  1366 × 768 px
- **THEN** todos los accesos, Ajustes y Cerrar sesión se ven sin desplazar el menú

#### Scenario: Página actual marcada en el menú

- **WHEN** el usuario está en `/me/ratings` y abre el menú de usuario o el panel móvil
- **THEN** el acceso "Valoraciones" lleva `aria-current="page"` y se distingue visualmente
- **AND** ningún otro acceso lleva `aria-current`

#### Scenario: Íconos decorativos

- **WHEN** un lector de pantalla recorre los accesos del menú
- **THEN** anuncia solo la etiqueta de cada acceso, sin el ícono

#### Scenario: Menú de usuario incluye los recorridos de artista

- **WHEN** un usuario autenticado abre el menú de usuario del Header
- **THEN** encuentra un único acceso "Progreso" que lleva a `/me/progress`
- **AND** no encuentra accesos separados a recorridos de artista ni a Caminos

#### Scenario: Sin posesivos en los accesos

- **WHEN** el usuario recorre las etiquetas de los accesos del menú, en cualquier locale
- **THEN** ninguna empieza por "Mi", "Mis", "My" ni equivalente

#### Scenario: Los títulos de grupo no son enlaces

- **WHEN** el usuario navega el menú con el teclado
- **THEN** el foco pasa por los accesos y no se detiene en los rótulos "Tu música" ni "Social"

#### Scenario: Apertura al posar el cursor en escritorio

- **WHEN** en escritorio el usuario posa el cursor sobre el control del menú, que muestra un
  cheurón hacia abajo junto a su nombre
- **THEN** el menú se despliega sin necesidad de hacer clic, tras una breve intención de
  apertura
- **AND** se repliega cuando el cursor abandona el control y el menú, tras un margen breve
- **AND** si el cursor vuelve dentro de ese margen, el menú sigue abierto

#### Scenario: Pasar de largo no abre el menú

- **WHEN** el cursor cruza el control del menú camino de otro elemento sin detenerse
- **THEN** el menú no se despliega

#### Scenario: Salirse al desplazar el menú no lo cierra

- **WHEN** el usuario despliega el menú con el cursor, lo desplaza con la rueda o el trackpad
  y el cursor sale del menú
- **THEN** el menú sigue abierto
- **AND** se cierra con un clic fuera, con `Escape`, con el control o al navegar
- **AND** si se abrió con un clic, la salida del cursor tampoco lo cierra

#### Scenario: Solicitudes pendientes sin indicador en el menú

- **WHEN** el usuario abre el menú y tiene solicitudes de seguimiento pendientes
- **THEN** el acceso a solicitudes enlaza a `/me/follow-requests` sin indicador numérico
- **AND** el control de notificaciones del Header cuenta las solicitudes nuevas

#### Scenario: Notificaciones en la fila superior móvil

- **WHEN** un usuario con sesión abre una página en un viewport por debajo de `lg`
- **THEN** el control de notificaciones se ve en la fila superior junto al botón del panel,
  sin abrir el panel

#### Scenario: Feed accesible solo desde el menú

- **WHEN** el usuario busca su feed de actividad en el Header
- **THEN** lo encuentra dentro del menú de usuario, como "Actividad" en el grupo "Social", y
  no como enlace de la barra general

#### Scenario: Cierre del menú con teclado

- **WHEN** el menú de usuario está abierto y el usuario pulsa `Escape`
- **THEN** el menú se cierra y el foco vuelve al control que lo abre

#### Scenario: Cierre del menú al navegar

- **WHEN** el menú de usuario está abierto y el usuario activa uno de sus enlaces
- **THEN** la aplicación navega a esa ruta y el menú queda cerrado

#### Scenario: Panel colapsado en viewport móvil

- **WHEN** un usuario con sesión abre el panel del Header en un viewport por debajo de `lg`
- **THEN** ve un bloque de barra general con Explorar, el enlace a `/lists` y el enlace
  "Comunidad" a `/activity`, sin campo de búsqueda, y un bloque de usuario que empieza por el control
  "Añadir" y sigue con los mismos accesos, íconos y rótulos de grupo del menú, en una sola
  columna, más el selector de locale y el cierre de sesión

#### Scenario: Herramientas de rol en el menú de usuario

- **WHEN** un usuario con permisos de moderación y de autoría editorial abre el menú de
  usuario
- **THEN** encuentra los accesos a Moderación (`/moderation`) y Administración (`/admin`) en
  un grupo propio del menú
- **AND** la barra general no muestra esos enlaces

#### Scenario: Sin permisos de rol

- **WHEN** un usuario sin permisos de moderación ni de autoría editorial abre el menú
- **THEN** el menú no muestra accesos a Moderación ni a Administración

#### Scenario: Sin desborde horizontal en anchos intermedios

- **WHEN** un usuario con sesión y todos los permisos de rol abre una página en un viewport
  de 800 px de ancho
- **THEN** el Header se muestra colapsado con el botón del panel y la página no tiene
  desplazamiento horizontal

#### Scenario: El menú de usuario incluye Mis valoraciones
- **WHEN** un usuario autenticado abre el menú de usuario del Header o el panel móvil
- **THEN** encuentra el acceso "Valoraciones", después de Diario, que lleva a `/me/ratings`

### Requirement: Marca en el Header

El Header SHALL mostrar como marca el monograma de la aplicación y, desde el punto de corte
`sm`, el nombre de la aplicación junto a él, tomado de un único texto localizado (`appName`),
de modo que cambiar el nombre provisional no exija tocar componentes. Entre los puntos de corte
`lg` y `xl`, donde la fila de escritorio no tiene margen para el buscador, el nombre SHALL
ocultarse y la marca SHALL quedar en el monograma. La marca SHALL enlazar
a Inicio y SHALL tener como nombre accesible el nombre de la aplicación seguido de «Inicio».
En la pantalla reducida de foco (onboarding) la marca SHALL mantener el mismo aspecto.

#### Scenario: Marca en escritorio
- **WHEN** una persona abre cualquier página en una pantalla de 1440 px
- **THEN** el Header muestra el monograma y el nombre de la aplicación, enlazados a Inicio

#### Scenario: Marca en escritorio estrecho
- **WHEN** una persona con sesión abre cualquier página en una pantalla de 1024 px
- **THEN** el Header muestra solo el monograma y la fila no desborda

#### Scenario: Marca en un teléfono
- **WHEN** una persona abre cualquier página en una pantalla de 390 px
- **THEN** el Header muestra solo el monograma, con el mismo enlace y nombre accesible

### Requirement: Acciones de cuenta en el Header sin sesión

Sin sesión, la zona de cuenta del Header SHALL ofrecer «Iniciar sesión» como acción
secundaria y «Crear cuenta» como acción principal, con el mismo texto que la acción de
registro del hero de Inicio y un área táctil de al menos 40 px de alto.

#### Scenario: Acciones sin sesión
- **WHEN** un visitante sin sesión abre cualquier página en escritorio
- **THEN** el Header muestra «Iniciar sesión», que abre `/auth/login`, y «Crear cuenta», que
  abre `/auth/register`

### Requirement: Enlace Torneos en la barra general

La barra general del header SHALL incluir "Torneos" (`/tournaments`) entre Listas y Comunidad. MUST marcarse como actual en la portada, en las
vistas por tipo y en las fichas y altas de cuadros compartidos, duelos, ligas y torneos en vivo. La barra MUST caber sin desbordar ni cortar textos
desde 1024 px, en español y en inglés, con sesión y sin ella.

#### Scenario: En la portada de Torneos
- **WHEN** se está en `/es/tournaments`
- **THEN** el enlace "Torneos" tiene `aria-current="page"`

#### Scenario: En la ficha de un duelo
- **WHEN** se está en `/es/duels/<id>`
- **THEN** el enlace "Torneos" tiene `aria-current="page"`

