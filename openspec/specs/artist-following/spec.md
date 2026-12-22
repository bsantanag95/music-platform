# artist-following Specification

## Purpose

Define la relación unilateral **usuario → artista** (`artist_follow`, cambio
`add-artist-following`, Fase 2 de `redefine-content-hierarchy`), separada del seguimiento
usuario → usuario. Seguir es inmediato y sin aprobación; seguir y dejar de seguir son
operaciones idempotentes que no crean favoritos ni valoraciones. En esta fase la relación
es señal de **afinidad, descubrimiento y organización personal**: el botón de seguir en la
página de artista, la superficie de gestión `/me/artists`, y la sección "Exploración" del
perfil (los artistas que el dueño sigue). **Sin notificaciones de lanzamiento**; el modelo
permite agregarlas después de forma aditiva.
## Requirements
### Requirement: Seguir y dejar de seguir un artista

Un usuario autenticado SHALL poder **seguir** y **dejar de seguir** un artista del
catálogo. La relación es **unilateral** (usuario → artista) y **no requiere aprobación**:
seguir surte efecto de inmediato. Ambas operaciones SHALL ser **idempotentes** — seguir a
quien ya se sigue, o dejar de seguir a quien no se sigue, SHALL responder con éxito sin
crear duplicados ni error. Seguir a un artista SHALL NOT crear un favorito, una valoración
ni ninguna otra señal: es una relación propia.

Esta capacidad, en esta fase, es **señal de afinidad, descubrimiento y organización
personal**. SHALL NOT incluir notificaciones de lanzamientos nuevos; el modelo de datos
SHALL permitir agregarlas después sin migrar la relación existente.

#### Scenario: Seguir un artista

- **WHEN** un usuario autenticado sigue a un artista que no seguía
- **THEN** queda siguiéndolo de inmediato, sin paso de aprobación, y sin que se cree un
  favorito o una valoración

#### Scenario: Seguir es idempotente

- **WHEN** un usuario sigue a un artista que ya sigue
- **THEN** la operación responde con éxito y la relación no se duplica

#### Scenario: Dejar de seguir sin haber seguido

- **WHEN** un usuario deja de seguir a un artista que no seguía
- **THEN** la operación responde con éxito sin error

#### Scenario: Artista inexistente

- **WHEN** un usuario intenta seguir a un artista cuyo id no existe
- **THEN** la API responde `404` con un código de error propio y no crea ninguna relación

### Requirement: Estado de seguimiento en la página de artista

La página de detalle de un artista SHALL mostrar un control de **seguir / siguiendo** en el
panel "Tu relación" de la cabecera, reflejando si el usuario en sesión sigue a ese artista.
Un visitante sin sesión SHALL ver en su lugar la invitación a iniciar sesión del panel. El
control SHALL NOT mostrar un conteo de seguidores; la cantidad de seguidores SHALL mostrarse
solo en el bloque de comunidad del artista, con el umbral mínimo de la capability
`artist-community-stats`.

#### Scenario: Usuario autenticado que no sigue

- **WHEN** un usuario autenticado abre la página de un artista que no sigue
- **THEN** ve un control "Seguir" que, al activarlo, pasa a "Siguiendo"

#### Scenario: Usuario autenticado que ya sigue

- **WHEN** un usuario autenticado abre la página de un artista que sigue
- **THEN** el control aparece en estado "Siguiendo" y permite dejar de seguir

#### Scenario: Visitante sin sesión

- **WHEN** una persona sin sesión abre la página de un artista
- **THEN** ve una invitación a iniciar sesión en lugar del control de seguir

#### Scenario: Conteo de seguidores en el bloque de comunidad

- **WHEN** 120 personas siguen al artista
- **THEN** el bloque de comunidad muestra "Lo siguen 120" y el control de seguir no muestra
  ninguna cifra

### Requirement: Superficie de gestión de artistas seguidos

El sistema SHALL exponer una ruta `/[locale]/me/artists` que liste **todos** los artistas que el
usuario en sesión sigue, del más reciente al más antiguo, sin cortar la lista. La ruta SHALL requerir sesión. El panel
del dueño del perfil SHALL incluir un enlace a esta superficie.

Un artista sin foto SHALL mostrar la carátula del disco que lo representa (`coverUrl`, `add-artist-portrait-fallback`) en la
cuadrícula y en la lista, dibujada como carátula y no como foto; solo sin ninguna carátula, el disco genérico.

Cada artista SHALL ofrecer un menú de acciones nombrado con el artista ("Acciones para «X»"), de al menos 44 px con
puntero grueso, con "Añadir a una lista", "Marcar como favorito" o "Quitar de favoritos" según su estado, y "Dejar de
seguir". La fila SHALL NOT llevar un botón de seguimiento. Dejar de seguir SHALL quitar la fila y ofrecer **Deshacer**,
que vuelve a seguir al artista y lo repone en su lugar.

La página SHALL ofrecer en su cabecera **"+ Seguir artista"**, que abre el diálogo de acciones rápidas en la acción
"Seguir artista"; al seguir a alguien desde ahí, la lista SHALL actualizarse sin recargar la página.

La lista SHALL acotarse con segmentos, cada uno con su cuenta sobre la lista completa: **Todos**, **Con novedades**
(artistas con un disco en el calendario de lanzamientos, no excluido, de los últimos 30 días o anunciado), **Grupos**
(tipo grupo, orquesta o coro) y **Solistas** (tipo persona). El orden SHALL ofrecer, además de Recientes y Alfabético,
**Último lanzamiento**: la fecha de su novedad o, si no tiene, la de su último disco publicado en la discografía
guardada, de la más reciente a la más antigua, con los artistas sin dato al final.

Cada artista SHALL mostrar, cuando se conocen, su país, su tipo (solista, grupo, orquesta o coro), su último disco
publicado con el año y enlace al álbum, y desde cuándo lo sigue. Un artista con novedad SHALL mostrarla destacada: "Sale
el <fecha>" si es futura o "Salió <fecha relativa>" si ya salió, con el título y enlace al álbum si está en el catálogo.
En la vista Gráfico, la foto de un artista con novedad SHALL llevar una insignia con la fecha o "Nuevo". La fila SHALL
NOT mostrar cifras de discos escuchados ni cuántos faltan.

Con el segmento Todos y al menos una novedad, la lista SHALL dividirse en "Con novedades" y "El resto", conservando el
orden elegido dentro de cada sección. En una pantalla ancha, la página SHALL mostrar al costado "Próximos lanzamientos":
hasta seis novedades, primero las que salen y luego las recientes; sin novedades, no hay riel.

La búsqueda, el orden y el segmento SHALL reflejarse en la URL (`q`, `sort`, `segment`) sin crear historial y
restaurarse al abrir el enlace. La
cabecera SHALL alinearse a la izquierda con migas, el título y cuántos artistas sigue. El modo de vista guardado SHALL
aplicarse sin mostrar antes el otro modo.

#### Scenario: Ver los artistas seguidos

- **WHEN** un usuario autenticado abre `/me/artists`
- **THEN** ve la lista de artistas que sigue, del más reciente al más antiguo, y puede
  dejar de seguir a cualquiera desde su menú de acciones

#### Scenario: Más de 50 artistas

- **WHEN** un usuario que sigue a 120 artistas abre `/me/artists` y busca al que siguió primero
- **THEN** la lista tiene los 120 y la búsqueda lo encuentra

#### Scenario: Dejar de seguir con Deshacer

- **WHEN** el usuario elige "Dejar de seguir" en el menú de Ratt
- **THEN** Ratt desaparece de la lista y un aviso ofrece Deshacer; al usarlo, vuelve a seguir a Ratt y la fila vuelve a
  su lugar

#### Scenario: Favorito según su estado

- **WHEN** el usuario abre el menú de un artista que ya marcó como favorito
- **THEN** ve "Quitar de favoritos" y no "Marcar como favorito"

#### Scenario: Seguir desde la página

- **WHEN** el usuario elige "+ Seguir artista", busca "Europe" y lo sigue
- **THEN** el diálogo confirma que lo sigue y, al cerrarlo, Europe aparece primero en la lista

#### Scenario: Con novedades

- **WHEN** el calendario de lanzamientos tiene un disco de Sabrina Carpenter que sale en dos semanas y ninguno de los
  demás artistas que sigue
- **THEN** el segmento "Con novedades" dice 1 y, elegido, muestra solo a Sabrina Carpenter

#### Scenario: Grupos y solistas

- **WHEN** el usuario sigue a 7 grupos y 3 solistas y elige "Solistas"
- **THEN** ve solo a los 3 solistas, y los segmentos dicen Todos 10, Grupos 7 y Solistas 3

#### Scenario: Orden por último lanzamiento

- **WHEN** el usuario elige "Último lanzamiento"
- **THEN** primero va el artista con un disco anunciado, luego los demás por la fecha de su último disco, y al final
  los que no tienen ninguno en el catálogo

#### Scenario: Detalle de la fila

- **WHEN** el usuario ve a Europe, un grupo sueco que sigue desde septiembre de 2026 y cuyo último disco es *Walk the
  Earth* (2017)
- **THEN** la fila dice "Suecia · Grupo · Último: Walk the Earth (2017) · Lo sigues desde sep 2026", con el disco
  enlazado

#### Scenario: Novedad destacada

- **WHEN** el calendario tiene un disco de Sabrina Carpenter que sale el 14 de noviembre
- **THEN** su fila dice "Sale el 14 nov" con el título del disco, va en la sección "Con novedades" y, en Gráfico, su
  foto lleva la insignia "14 nov"

#### Scenario: Próximos lanzamientos

- **WHEN** dos artistas que sigue tienen novedades y el usuario abre `/me/artists` en una pantalla ancha
- **THEN** ve al costado "Próximos lanzamientos" con las dos, primero la que sale antes

#### Scenario: Búsqueda y orden en la URL

- **WHEN** el usuario busca "que" con orden alfabético y recarga
- **THEN** la URL contiene `q=que&sort=alpha` y la lista sigue filtrada y ordenada

#### Scenario: Lista vacía

- **WHEN** un usuario que no sigue a ningún artista abre `/me/artists`
- **THEN** ve un estado vacío claro, sin filas ni error, con un enlace a buscar artistas

#### Scenario: Sin sesión

- **WHEN** una persona sin sesión abre `/me/artists`
- **THEN** es redirigida al login

### Requirement: Sección "Exploración" del perfil

El perfil SHALL exponer una sección **"Exploración"** con los artistas que el dueño sigue,
presentados como rejilla (nombre + monograma/foto, enlace a la página del artista; un artista sin foto muestra la carátula
del disco que lo representa, `coverUrl`, `add-artist-portrait-fallback`, y solo sin ninguna el disco genérico). La
sección SHALL renderizarse solo en los niveles de acceso **autorizado y dueño** y SHALL NOT
renderizarse cuando el dueño no sigue a ningún artista. SHALL ubicarse después de la huella
de gusto y antes de los estantes de contenido.

Cada artista seguido que además tenga un recorrido propio del dueño (capacidad
`artist-journey`) en estado **en curso** o **completo** SHALL mostrar, sobre su tarjeta, un
indicador discreto de ese estado. Un recorrido en estado **archivado**, o la ausencia de un
recorrido, SHALL NOT producir ningún indicador — no existe un estado "pendiente" ni una marca
de ausencia. La sección SHALL NOT mostrar ningún conteo agregado de recorridos (por ejemplo,
"N recorridos completados") en ningún punto de la cabecera del perfil o de la sección.

#### Scenario: Perfil con artistas seguidos

- **WHEN** un visitante autorizado abre un perfil cuyo dueño sigue a varios artistas
- **THEN** ve la sección "Exploración" con esos artistas, después de la huella de gusto

#### Scenario: Perfil sin artistas seguidos

- **WHEN** el dueño no sigue a ningún artista
- **THEN** la sección "Exploración" no aparece y el resto del perfil se compone sin
  espacios vacíos

#### Scenario: Visitante no autorizado

- **WHEN** un visitante no autorizado abre un perfil privado
- **THEN** no ve la sección "Exploración"

#### Scenario: Artista seguido con recorrido en curso

- **WHEN** un artista seguido por el dueño tiene un recorrido propio del dueño en estado en
  curso
- **THEN** su tarjeta en "Exploración" muestra el indicador de estado en curso

#### Scenario: Artista seguido con recorrido completo

- **WHEN** un artista seguido por el dueño tiene un recorrido propio del dueño en estado
  completo
- **THEN** su tarjeta en "Exploración" muestra el indicador de estado completo

#### Scenario: Artista seguido con recorrido archivado

- **WHEN** un artista seguido por el dueño tiene un recorrido propio del dueño archivado
- **THEN** su tarjeta en "Exploración" no muestra ningún indicador de recorrido

#### Scenario: Artista seguido sin recorrido

- **WHEN** un artista seguido por el dueño no tiene ningún recorrido activado
- **THEN** su tarjeta en "Exploración" no muestra ningún indicador de recorrido, y en
  particular no muestra un estado "pendiente"

#### Scenario: Sin conteo agregado de recorridos

- **WHEN** el dueño del perfil tiene varios recorridos completos entre sus artistas seguidos
- **THEN** ningún punto del perfil muestra un número total de recorridos completados

