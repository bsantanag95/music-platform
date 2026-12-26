# album-discovery Specification

## Purpose

Superficie pública `/explore` centrada en álbumes: colecciones editoriales de un usuario
curador (vía `user_list_featured`), exploración por década y por género desde datos de
catálogo, y rieles por reglas (mejor valorados, más reseñados) con degradación grácil ante
poca data. Descubrimiento editorial y por reglas, nunca personalizado por afinidad. Primera
pieza de la Fase 0 de `redefine-content-hierarchy` que hace visible al álbum como unidad
cultural. En Fase 1 solo álbumes; artistas, canciones y listas son pestañas futuras.
## Requirements
### Requirement: Superficie de descubrimiento de álbumes

El sistema SHALL exponer una vista pública en `/{locale}/explore` para los locales
soportados, accesible con y sin sesión, que presenta el descubrimiento de álbumes. La vista
SHALL componer, en este orden, las secciones que tengan contenido:

1. Colecciones
2. Popular ahora
3. Mejor valorados de la comunidad
4. Exploración por género
5. Exploración por década
6. Lanzamientos (Novedades y Próximos lanzamientos)
7. Premios
8. Salón de la Fama

Colecciones SHALL ser **una sola sección**, con un único orden, un único tope y un único enlace "Ver todas" a la
página de colecciones: la vista SHALL NOT separar las colecciones curadas de las generadas por plantilla, porque la
forma en que se mantiene una colección no es información para quien mira. Exploración por década y Exploración por género SHALL ser
**secciones independientes**, cada una con su propia lógica de navegación (abren listados filtrados con parámetros
distintos). Novedades y Próximos lanzamientos SHALL ser **las dos partes de una sola sección Lanzamientos** (ancla
`lanzamientos`), cada parte con su propio listado completo. Las dos secciones de la comunidad (Popular ahora y Mejor valorados)
SHALL ir juntas, una detrás de otra. Premios SHALL mostrar una entrada por premio competitivo, con su ceremonia más reciente y su
ganador destacado **como texto**, enlazada a su página de ceremonia, y un enlace al hub de premios (capacidad `music-awards`). Salón de la Fama SHALL mostrar la última clase cerrada de cada salón de la fama, sin mezclarse con Premios. El descubrimiento SHALL ser editorial y por reglas: SHALL
NOT usar recomendación algorítmica ni personalización por afinidad. La vista SHALL centrarse en
álbumes; la única sección que muestra artistas y canciones SHALL ser Popular ahora, con sus pestañas,
y la vista SHALL NOT ofrecer listas como objetivo de descubrimiento.

#### Scenario: Visita pública

- **WHEN** una persona con o sin sesión abre `/es/explore` o `/en/explore`
- **THEN** ve las secciones de descubrimiento de álbumes con las etiquetas de interfaz en
  el locale activo y los datos musicales sin traducir

#### Scenario: Sección sin contenido se omite

- **WHEN** una sección de la vista no tiene contenido que mostrar
- **THEN** esa sección no se renderiza — la vista se compone solo con las que sí tienen
  contenido, sin huecos ni mensajes de "vacío"

#### Scenario: Sin recomendación personalizada

- **WHEN** dos usuarios distintos con sesión abren `/explore`
- **THEN** ambos ven la misma composición: el contenido no depende de a quién siguen ni de
  su actividad

#### Scenario: Sección Premios

- **WHEN** hay ceremonias de premios cargadas
- **THEN** `/explore` muestra, después de Lanzamientos, una fila con una entrada por cada premio, con su ceremonia más reciente y su
  ganador destacado como texto, sin carátula, y un enlace a `/awards`; sin ceremonias, la sección se omite

#### Scenario: Premios de varios premios

- **WHEN** hay cargadas ceremonias de cinco premios, tres de ellas de febrero
- **THEN** la sección muestra cinco entradas, una por premio, de la ceremonia más reciente a la más antigua, y ningún premio queda fuera por haber otros con ceremonias más recientes

#### Scenario: Sección Salón de la Fama

- **WHEN** hay una clase cerrada de un salón de la fama cargada
- **THEN** `/explore` muestra, inmediatamente después de Premios y como última sección, la sección Salón de la Fama con la última
  clase de cada salón y un enlace a todas las clases; sin clases cerradas, la sección se omite

#### Scenario: Premios sin salones de la fama

- **WHEN** hay cargados premios competitivos y un salón de la fama
- **THEN** la sección Premios muestra una entrada por cada premio competitivo y ninguna del salón

#### Scenario: La comunidad antes que la década

- **WHEN** `/explore` muestra Popular ahora, Mejor valorados, Exploración por década y Salón de la Fama
- **THEN** el riel de mejor valorados aparece justo después de Popular ahora y antes de la exploración por década, y Salón de la
  Fama cierra la página

#### Scenario: Lanzamientos en una sola sección

- **WHEN** hay novedades y próximos lanzamientos
- **THEN** `/explore` muestra una sola sección Lanzamientos, después de la exploración por década, con Novedades y Próximos
  lanzamientos como sus dos partes

#### Scenario: Colecciones abre la página

- **WHEN** `/explore` renderiza la sección Colecciones
- **THEN** es la primera sección de la página y encabeza el recorrido, antes de Popular ahora y de la exploración por género

#### Scenario: Popular ahora después de Colecciones

- **WHEN** `/explore` renderiza Colecciones y Popular ahora
- **THEN** Popular ahora es la segunda sección, antes de la exploración por género

### Requirement: Colecciones destacadas

La vista `/explore` SHALL mostrar las colecciones destacadas en **una sola sección**, con las filas **vigentes** de
`user_list_featured` (`starts_at` pasado y `expires_at` nulo o futuro) cuya lista sea pública, visible y de álbumes,
sin distinguir el origen: las curadas a mano (`source='curated'`, de listas oficiales no retiradas) y las generadas
por plantilla (`source='template'`) SHALL compartir la sección, el orden y el tope.

La sección SHALL ordenarse por `weight` descendente y, a igualdad, por `rank` ascendente, con un máximo de **6 tarjetas**, y
SHALL mostrarse siempre que exista al menos una colección vigente. Cada colección SHALL presentarse con su título, la
etiqueta de su familia, su conteo de ítems y sus carátulas disponibles, y SHALL enlazar a su página de detalle. La
sección SHALL ofrecer un enlace "Ver todas" a la página de colecciones, donde están las demás.

Desde un ancho de escritorio (`lg`) las colecciones SHALL formar un **mosaico** sin desplazamiento, la misma forma que en
Inicio: con 6, la primera como **destacada** (dos columnas y dos filas, hasta ocho carátulas y su descripción), cuatro
medianas (pila de fundas, sin descripción) y la sexta a lo ancho con su descripción y una tira de carátulas; con 5, la
destacada y cuatro medianas; con 4 o menos, una fila de medianas. Un mosaico no esconde tarjetas detrás de un
desplazamiento que nadie garantiza hacer, así que SHALL NOT llevar controles anterior y siguiente. Por debajo de `lg` las
mismas tarjetas SHALL formar una fila con desplazamiento horizontal por gesto táctil nativo, con `scroll-snap` y la
siguiente tarjeta asomando, sin controles. Cada tarjeta SHALL llevar la etiqueta de su familia como sello. La tarjeta SHALL
NOT indicar si la colección se armó a mano o por plantilla.

#### Scenario: Con colecciones sembradas

- **WHEN** existen filas curadas y filas generadas vigentes
- **THEN** `/explore` muestra una sola sección "Colecciones" con las dos clases mezcladas, ordenadas por peso y rank, sin
  rótulo que distinga su origen

#### Scenario: Colección vencida

- **WHEN** una fila de `user_list_featured` tiene `expires_at` en el pasado
- **THEN** su colección no aparece en la sección

#### Scenario: Tope de tarjetas

- **WHEN** hay más de 6 colecciones vigentes
- **THEN** la sección muestra solo las 6 primeras según el orden definido, y "Ver todas" lleva a las demás

#### Scenario: Sin curaduría publicada

- **WHEN** no hay ninguna colección curada vigente
- **THEN** la sección se muestra con normalidad solo con las generadas, sin un bloque vacío ni un mensaje aparte

#### Scenario: Sin colecciones destacadas

- **WHEN** ninguna lista tiene fila vigente en `user_list_featured`
- **THEN** la sección no aparece en `/explore`

#### Scenario: Etiqueta de familia

- **WHEN** se muestra una colección generada por `grammy-winners`
- **THEN** su tarjeta lleva la etiqueta "Premios"

#### Scenario: Familia de una colección manual

- **WHEN** se muestra una colección curada a la que se asignó la familia `discovery`
- **THEN** su tarjeta lleva la etiqueta "Descubrimiento", igual que una generada de esa familia

#### Scenario: Controles de desplazamiento

- **WHEN** se abre `/explore` a 390 px con 6 colecciones vigentes
- **THEN** las tarjetas forman una fila que se desliza con el gesto táctil, con la siguiente tarjeta asomando, y no hay
  controles anterior y siguiente

#### Scenario: Todo cabe en pantalla

- **WHEN** se abre `/explore` en un ancho de escritorio
- **THEN** todas las colecciones de la sección se ven sin desplazar y no hay controles de desplazamiento

#### Scenario: Seis de un vistazo

- **WHEN** hay 10 colecciones vigentes y se abre `/explore` en un ancho de escritorio
- **THEN** se ven 6 tarjetas en mosaico: la primera destacada con su descripción y hasta ocho carátulas, cuatro medianas y la
  sexta a lo ancho; las otras 4 quedan en la página de colecciones

#### Scenario: Cinco colecciones

- **WHEN** hay exactamente 5 colecciones vigentes y se abre `/explore` en un ancho de escritorio
- **THEN** el mosaico muestra la destacada y cuatro medianas, sin hueco ni tarjeta a lo ancho

#### Scenario: Pocas colecciones

- **WHEN** hay 3 colecciones vigentes
- **THEN** en escritorio se muestran como una fila de tres tarjetas medianas, sin destacada

### Requirement: Novedades

La vista `/explore` SHALL incluir, como primera parte de la sección **Lanzamientos**, la parte **Novedades** con los release-groups de categoría
`studio` o `single_ep` cuya `first_release_date` (fecha completa, con precisión diaria) caiga
entre hoy menos `NEW_RELEASE_WINDOW_DAYS` días (90) y hoy, inclusive, ordenados por
`first_release_date` descendente y, ante empate, por `id`, acotado a `RAIL_SIZE` álbumes. La parte
SHALL excluir los álbumes sin `first_release_date` (solo año o mes conocidos), los de fecha
posterior a hoy y los sin carátula. La parte SHALL omitirse por completo cuando haya menos de
`MIN_ALBUMS_FOR_SECTION` álbumes elegibles. La sección Lanzamientos SHALL tener la forma del **horario** de Inicio: cada
parte es una lista de filas con columnas fijas —la fecha de lanzamiento (día y mes), la carátula pequeña, el título con su
artista y un estado—, con las primeras 6 filas visibles y el resto detrás de un "Ver N más" nativo que funciona sin JavaScript.
El estado de una novedad SHALL ser "Publicado". Cada parte SHALL ofrecer "Ver todo →" hacia su listado completo. Desde `lg`
las dos partes SHALL ir en dos columnas, Novedades a la izquierda; por debajo, una sobre otra. Cada parte SHALL llevar el
ancla de su nombre (`novedades`, `proximos`) para que los enlaces existentes sigan llegando. El riel de Novedades de la
página de género NO SHALL verse afectado por este requisito.

#### Scenario: Riel de novedades

- **WHEN** hay al menos `MIN_ALBUMS_FOR_SECTION` álbumes de estudio o single/EP con carátula lanzados en los
  últimos 90 días
- **THEN** `/explore` muestra la parte Novedades con los más recientes primero por fecha de lanzamiento, con
  la fecha en cada fila y un enlace "Ver todo →" a `/explore?novedades=1`

#### Scenario: Fuera de la ventana

- **WHEN** un álbum se lanzó hace 120 días
- **THEN** no aparece en la parte Novedades

#### Scenario: Lanzamiento futuro

- **WHEN** un álbum tiene `first_release_date` posterior a hoy
- **THEN** no aparece en la parte Novedades

#### Scenario: Fecha parcial

- **WHEN** un álbum solo tiene `first_release_year` (sin `first_release_date`)
- **THEN** no aparece en la parte Novedades

#### Scenario: Sin carátula

- **WHEN** un álbum reciente no tiene `cover_thumb_url`
- **THEN** no aparece en la parte Novedades

#### Scenario: Pocas novedades

- **WHEN** hay menos de `MIN_ALBUMS_FOR_SECTION` álbumes elegibles en la ventana
- **THEN** `/explore` no renderiza la parte Novedades ni un mensaje de vacío

#### Scenario: Orden dentro del mismo año

- **WHEN** dos álbumes de 2026 se lanzaron el 3 de mayo y el 20 de septiembre
- **THEN** el de septiembre aparece antes, sin importar cuál entró primero al catálogo

### Requirement: Rieles por reglas con degradación grácil

La vista `/explore` SHALL incluir un riel de **mejor valorados** (álbumes por valoración
agregada de `rating`) y la sección **Popular ahora** (capacidad `popularity`), que reemplaza al
antiguo riel de más reseñados. El sistema SHALL distinguir dos umbrales, con nombres y significados diferentes:

- **Elegibilidad del álbum** (`MIN_RATINGS_PER_ALBUM` para el riel de valorados; para Popular ahora,
  las personas distintas de la capacidad `popularity`): un álbum solo entra si alcanza ese mínimo. Esto evita
  que un promedio alto con muy pocas señales quede por encima de uno respaldado por muchas.
- **Visibilidad del riel** (`MIN_ALBUMS_FOR_SECTION`): el riel de valorados se muestra solo si el número
  de álbumes elegibles alcanza ese mínimo; Popular ahora sigue su propia ventana y sus mínimos por tipo.

Cada riel por reglas SHALL calcularse **sin tabla materializada**, y SHALL **omitirse por completo** cuando no
alcanza su mínimo — no SHALL mostrarse vacío ni con un texto de "todavía no hay datos". Los umbrales SHALL vivir
en constantes del servicio, ajustables sin migración.

#### Scenario: Riel oculto por falta de datos

- **WHEN** menos de `MIN_ALBUMS_FOR_SECTION` álbumes tienen al menos
  `MIN_RATINGS_PER_ALBUM` valoraciones
- **THEN** el riel de mejor valorados no aparece en `/explore`

#### Scenario: Riel visible cuando hay datos

- **WHEN** al menos `MIN_ALBUMS_FOR_SECTION` álbumes alcanzan `MIN_RATINGS_PER_ALBUM`
  valoraciones
- **THEN** el riel de mejor valorados aparece, ordenado por la valoración agregada de esos
  álbumes elegibles, sin tabla materializada

#### Scenario: Un promedio alto con pocas señales no domina el riel

- **WHEN** un álbum tiene un promedio de 5,0 con una sola valoración y otro tiene 4,7 con
  muchas
- **THEN** el primero no aparece en "mejor valorados" (no alcanza `MIN_RATINGS_PER_ALBUM`)
  y el riel no lo pone por encima del segundo

#### Scenario: Más reseñados

- **WHEN** se abre `/explore`
- **THEN** no hay un riel de más reseñados: su lugar lo ocupa Popular ahora, donde las reseñas son uno de los gestos que cuentan

### Requirement: Acceso desde la navegación global

El sistema SHALL exponer un enlace a `/explore` en la navegación global (encabezado y pie),
visible con y sin sesión. La aparición del enlace y la disponibilidad de la ruta SHALL
estar controladas por un flag de configuración leído en el servidor: con el flag apagado,
el enlace SHALL NOT mostrarse y `/explore` SHALL redirigir a Inicio.

#### Scenario: Flag encendido

- **WHEN** el flag de descubrimiento está encendido
- **THEN** el enlace a `/explore` aparece en el encabezado y el pie para cualquier
  visitante, y la ruta responde con la superficie de descubrimiento

#### Scenario: Flag apagado

- **WHEN** el flag de descubrimiento está apagado
- **THEN** el enlace no aparece en ninguna parte y abrir `/explore` redirige a Inicio

### Requirement: Cuenta curadora como fuente del contenido editorial

El sistema SHALL disponer de una cuenta de usuario **curadora** —`app_user` con
`username` `exploracion`, `display_name` `Exploración`, sin `password_hash`, con
`profile_visibility` público— cuyas listas públicas de álbumes son la fuente del contenido
editorial de `/explore`. La cuenta SHALL NOT poder iniciar sesión (no tiene credenciales ni
`auth_identity`). El contenido editorial SHALL sembrarse mediante un script idempotente, no
mediante una interfaz de administración en la aplicación.

#### Scenario: La cuenta curadora no puede autenticarse

- **WHEN** alguien intenta iniciar sesión con el `username` de la cuenta curadora
- **THEN** el intento falla como cualquier credencial inválida y no se crea sesión

#### Scenario: El seed es idempotente

- **WHEN** el script de siembra se ejecuta dos veces
- **THEN** la segunda ejecución no duplica la cuenta, las listas ni sus ítems

#### Scenario: Álbum de una colección que no está en el catálogo local

- **WHEN** el script de siembra referencia un álbum por `mbid` que aún no fue ingerido
- **THEN** ese ítem se omite con un aviso y el resto de la colección se siembra igual

### Requirement: Próximos lanzamientos

La vista `/explore` SHALL incluir, como segunda parte de la sección **Lanzamientos** (junto a Novedades), la parte
**Próximos lanzamientos** con los release-groups de categoría `studio` o `single_ep` cuya `first_release_date` (fecha
completa) sea posterior a hoy y no pase de hoy más `UPCOMING_WINDOW_DAYS` días (180), ordenados por
`first_release_date` ascendente y, ante empate, por `id`, acotado a `RAIL_SIZE` álbumes. La parte SHALL excluir
los álbumes sin `first_release_date`, los de fecha igual o anterior a hoy y los sin carátula, SHALL NOT ordenar
por popularidad ni limitar por artista o familia de géneros, y SHALL omitirse por completo cuando haya menos de
`MIN_ALBUMS_FOR_SECTION` álbumes elegibles. Cada fila SHALL mostrar la fecha de lanzamiento (día y mes) y, como
estado, la **cuenta regresiva** ("Hoy", "Mañana", "En 5 días"), resaltada. La parte SHALL ser igual para todas las personas
y SHALL ofrecer "Ver todo →" hacia el listado completo. Sin novedades, Próximos lanzamientos SHALL ocupar sola la sección;
sin ninguna de las dos partes, la sección Lanzamientos SHALL omitirse.

#### Scenario: Riel de próximos lanzamientos

- **WHEN** hay al menos `MIN_ALBUMS_FOR_SECTION` álbumes de estudio o single/EP con carátula que salen en los
  próximos 180 días
- **THEN** `/explore` muestra, junto a Novedades, la parte Próximos lanzamientos con los más cercanos primero, la fecha y la cuenta regresiva en cada fila

#### Scenario: Lo de hoy no es un próximo lanzamiento

- **WHEN** un álbum tiene `first_release_date` igual a hoy
- **THEN** aparece en Novedades y no en Próximos lanzamientos

#### Scenario: Fuera de la ventana

- **WHEN** un álbum sale dentro de 200 días
- **THEN** no aparece en la parte Próximos lanzamientos

#### Scenario: Fecha parcial o sin carátula

- **WHEN** un álbum futuro solo tiene `first_release_year`, o no tiene `cover_thumb_url`
- **THEN** no aparece en la parte Próximos lanzamientos

#### Scenario: Pocos próximos lanzamientos

- **WHEN** hay menos de `MIN_ALBUMS_FOR_SECTION` álbumes elegibles
- **THEN** `/explore` no renderiza esa parte ni un mensaje de vacío

#### Scenario: Sin recorte por artista

- **WHEN** un artista tiene dos lanzamientos futuros dentro de la ventana
- **THEN** ambos pueden aparecer en la parte

#### Scenario: Horario de dos columnas

- **WHEN** hay 12 novedades y 9 próximos lanzamientos y se abre `/explore` a 1440 px
- **THEN** la sección Lanzamientos muestra Novedades a la izquierda y Próximos a la derecha, seis filas en cada una, y "Ver 6 más"
  y "Ver 3 más" despliegan el resto en la misma página, también sin JavaScript

#### Scenario: Cuenta regresiva

- **WHEN** un próximo lanzamiento sale mañana
- **THEN** su fila muestra la fecha y el estado "Mañana"

#### Scenario: Solo próximos

- **WHEN** no hay novedades suficientes y sí próximos lanzamientos
- **THEN** la sección Lanzamientos muestra solo la parte Próximos lanzamientos, a todo el ancho

### Requirement: Listado completo de próximos lanzamientos

`/explore?proximos=1` SHALL mostrar el listado completo y paginado (`FILTERED_PAGE_SIZE`) de los álbumes que
cumplen las condiciones del riel de próximos lanzamientos, en orden cronológico ascendente por
`first_release_date` y `id`, con la fecha de lanzamiento en cada tarjeta. SHALL permitir filtrar por tipo
(`tipo=`) y paginar (`page=`), SHALL NOT ofrecer selector de orden, y SHALL NOT aplicar el umbral
`MIN_ALBUMS_FOR_SECTION`. SHALL ofrecer cortes hermanos para saltar al listado de novedades. Sin resultados
SHALL mostrar el estado vacío del listado. El corte SHALL tener menor prioridad que década, familia y género, y
mayor que el de novedades, cuando se combinan en la URL.

#### Scenario: Listado completo

- **WHEN** una persona abre `/explore?proximos=1` y hay 30 álbumes futuros elegibles
- **THEN** ve 24 en orden cronológico y un enlace a la página siguiente con los 6 restantes

#### Scenario: Filtro por tipo

- **WHEN** abre `/explore?proximos=1&tipo=studio`
- **THEN** ve solo álbumes de estudio, sin selector de orden

#### Scenario: Pocos resultados

- **WHEN** solo hay 2 álbumes futuros elegibles
- **THEN** el listado los muestra igual, aunque el riel de la portada esté omitido

#### Scenario: Sin resultados

- **WHEN** no hay álbumes futuros elegibles
- **THEN** el listado muestra el estado vacío

#### Scenario: Salto al listado de novedades

- **WHEN** una persona está en `/explore?proximos=1&tipo=studio`
- **THEN** ve los cortes hermanos "Novedades" y "Próximos lanzamientos" con el segundo marcado, y el enlace a
  Novedades conserva el tipo y vuelve a la página 1

### Requirement: Listado completo de novedades

`/explore?novedades=1` SHALL mostrar el listado completo y paginado (`FILTERED_PAGE_SIZE`) de los álbumes que
cumplen las condiciones del riel de novedades (misma ventana de `NEW_RELEASE_WINDOW_DAYS`), en orden
cronológico descendente por `first_release_date` y `id`, con la fecha de lanzamiento en cada tarjeta. SHALL
permitir filtrar por tipo (`tipo=`) y paginar (`page=`), SHALL NOT ofrecer selector de orden, SHALL NOT aplicar
el umbral `MIN_ALBUMS_FOR_SECTION` y SHALL ofrecer cortes hermanos para saltar al listado de próximos
lanzamientos. Sin resultados SHALL mostrar el estado vacío del listado. El corte SHALL tener menor prioridad que
década, familia, género y próximos lanzamientos cuando se combinan en la URL.

#### Scenario: Listado completo

- **WHEN** una persona abre `/explore?novedades=1` y hay 40 álbumes elegibles en los últimos 90 días
- **THEN** ve 24 con el más reciente primero y un enlace a la página siguiente con los 16 restantes

#### Scenario: Filtro por tipo

- **WHEN** abre `/explore?novedades=1&tipo=single_ep`
- **THEN** ve solo singles y EPs, sin selector de orden

#### Scenario: Pocas novedades

- **WHEN** solo hay 3 álbumes elegibles
- **THEN** el listado los muestra igual, aunque el riel de la portada esté omitido

#### Scenario: Sin resultados

- **WHEN** no hay álbumes elegibles en la ventana
- **THEN** el listado muestra el estado vacío

#### Scenario: Salto al listado de próximos lanzamientos

- **WHEN** una persona está en `/explore?novedades=1`
- **THEN** ve los cortes hermanos "Novedades" y "Próximos lanzamientos" con el primero marcado

#### Scenario: Prioridad entre cortes

- **WHEN** la URL trae `novedades=1` y `proximos=1`
- **THEN** se muestra el listado de próximos lanzamientos

### Requirement: Navegación rápida de Explorar

La vista `/explore` SHALL mostrar, bajo el título, una fila de enlaces ("En esta página") con un enlace por cada
sección que se renderiza, en el mismo orden de la página, cada uno hacia el ancla de su sección: `colecciones`,
`popular`, `mejor-valorados`, `generos`, `decadas`, `lanzamientos`, `premios` y `salon-de-la-fama`. La fila SHALL NOT
enlazar a una sección omitida y SHALL omitirse por completo cuando se rendericen menos de 4 secciones. La fila SHALL
quedar fija bajo la cabecera global mientras se recorre la portada, sin tapar el título de la sección a la que se salta, y SHALL
marcar como actual (`aria-current`) el enlace de la sección que está a la vista. Sin JavaScript, la fila SHALL seguir funcionando como
enlaces a las anclas, sin sección marcada. En pantallas angostas la fila SHALL desplazarse en horizontal y SHALL mantener visible el
enlace marcado. Las etiquetas SHALL ser cortas y estar en el locale activo.

#### Scenario: Fila con todas las secciones

- **WHEN** `/es/explore` renderiza las 8 secciones
- **THEN** la fila muestra "Colecciones, Popular, Mejor valorados, Géneros, Décadas, Lanzamientos, Premios, Salón de la Fama",
  cada una enlazada a su ancla

#### Scenario: Sección omitida

- **WHEN** Novedades y Próximos lanzamientos no tienen contenido
- **THEN** la sección Lanzamientos no se renderiza, la fila no la incluye y ninguno de sus enlaces apunta a un ancla inexistente

#### Scenario: Lanzamientos con una sola parte

- **WHEN** solo hay próximos lanzamientos
- **THEN** la fila incluye "Lanzamientos" y su enlace lleva a la sección, que muestra solo esa parte

#### Scenario: Pocas secciones

- **WHEN** `/explore` renderiza solo 3 secciones
- **THEN** la fila de navegación rápida no aparece

#### Scenario: Salto a una sección

- **WHEN** una persona activa "Premios" en la fila
- **THEN** la página se desplaza a la sección Premios sin que el encabezado global ni la fila fija tapen su título

#### Scenario: La fila acompaña al bajar

- **WHEN** una persona baja hasta la sección Décadas
- **THEN** la fila sigue visible bajo la cabecera global y el enlace "Décadas" está marcado como actual

#### Scenario: Sin JavaScript

- **WHEN** la portada de Explorar se carga sin JavaScript
- **THEN** la fila muestra los enlaces a las anclas y ninguno aparece marcado

### Requirement: Vista de familia de géneros

El listado de una familia (`/{locale}/explore?familia=<clave>`) SHALL mostrar, en este orden, el título de la familia sin rótulo
de tipo de corte encima, una fila de **géneros de la familia**, un selector de **otras familias** plegado y los filtros de tipo y orden
sobre la rejilla. La fila de géneros SHALL ofrecer hasta 12 chips con los géneros de estilo más grandes de la familia (por número de
álbumes con ese género efectivo), cada uno enlazado a la página del género (`/{locale}/genre/<slug>`), con el nombre en el idioma activo
y sin mostrar ninguna cifra. El selector de otras familias SHALL ser un desplegable cerrado por defecto que lista las familias que
muestra la portada (con álbumes y, si son escenas, con el mínimo de artistas) y marca la actual, agrupadas bajo «Por sonido»,
«Por escena» y «Otras formas», sin títulos de grupos vacíos. Una escena abierta por su dirección que no
llega al mínimo SHALL mostrar su listado y SHALL NOT sumarse al selector. Ningún listado de década, familia, género, novedades o próximos SHALL mostrar un rótulo de tipo de corte sobre
su título.

#### Scenario: Géneros de la familia

- **WHEN** una persona abre `/es/explore?familia=rock`
- **THEN** ve una fila de géneros de Rock (por ejemplo "hard rock" y "psychedelic rock"), cada uno enlazado a su página, sin números

#### Scenario: Página completa del género

- **WHEN** elige un género de la fila
- **THEN** llega a la página del género con su descripción, subgéneros, artistas y listas

#### Scenario: Selector de familias plegado

- **WHEN** la vista de familia se abre por primera vez
- **THEN** el selector de otras familias, agrupado por sonido y por escena, está cerrado y el primer disco queda a la vista sin una fila de veinte chips antes

#### Scenario: Escena bajo el mínimo abierta por su dirección

- **WHEN** se abre `/explore?familia=african` y la escena tiene menos de 5 artistas
- **THEN** se ve su listado y sus géneros, y el selector de otras familias no la incluye

#### Scenario: Cambio de familia

- **WHEN** abre el selector y elige Jazz
- **THEN** llega a `/explore?familia=jazz` conservando el tipo y el orden elegidos

#### Scenario: Sin rótulo sobre el título

- **WHEN** se abre un listado de década, familia, género, novedades o próximos
- **THEN** el título va directamente bajo la miga de pan, sin un rótulo de tipo de corte encima

#### Scenario: Familia con pocos géneros

- **WHEN** una familia tiene menos de 12 géneros con álbumes
- **THEN** la fila muestra solo los que tienen álbumes

### Requirement: Sección Popular ahora

La vista `/explore` SHALL mostrar la sección **Popular ahora** (ancla `popular`) con la popularidad reciente de la comunidad
(capacidad `popularity`) en tres pestañas: **Álbumes**, **Artistas** y **Canciones**. Álbumes SHALL mostrarse como un **top numerado**
de hasta `RAIL_SIZE` discos: cada disco con su posición en cifras grandes de contorno junto a la carátula (la n.º 1 en ámbar), todas las
carátulas del mismo tamaño, y debajo el título, el artista y la cifra; desde `md` en una rejilla de cuatro columnas (seis desde `lg`) que
se ve entera sin desplazar y, por debajo, en una fila con desplazamiento táctil. La posición SHALL ser la del orden de la lista (`ol`); la
cifra grande es decorativa. Artistas y Canciones SHALL mostrarse como un ranking de hasta 10: el n.º 1 como pieza grande y el resto numerado
en lista, el artista con su foto si la hay (sin foto, la carátula del disco que lo representa, `add-artist-portrait-fallback`, como cuadrado) y la canción con la carátula de su disco y su artista. Cada ítem SHALL enlazar a su página. El subtítulo SHALL decir la ventana usada ("este mes", "en los
últimos 3 meses" o "de siempre"); con pestañas de ventanas distintas, el subtítulo SHALL ser el de la pestaña activa. Una pestaña sin
resultado SHALL NOT mostrarse y, sin ninguna, la sección SHALL omitirse. La primera pestaña con resultado SHALL estar activa al cargar,
cambiar de pestaña SHALL NOT pedir datos al servidor y, sin JavaScript, SHALL verse la pestaña de álbumes. Las pestañas SHALL ser
accesibles por teclado (`tablist`, flechas). La cifra "N personas" SHALL aparecer solo desde 5.

#### Scenario: Tres pestañas

- **WHEN** hay álbumes, artistas y canciones con actividad suficiente
- **THEN** la sección muestra las tres pestañas, con Álbumes activa

#### Scenario: Sin canciones populares

- **WHEN** no hay gestos sobre canciones
- **THEN** la pestaña Canciones no aparece y las otras dos sí

#### Scenario: Ventana honesta

- **WHEN** los álbumes populares se calcularon con todos los gestos por falta de actividad reciente
- **THEN** el subtítulo dice "de siempre", no "este mes"

#### Scenario: Cambio de pestaña

- **WHEN** una persona elige la pestaña Artistas
- **THEN** ve la lista numerada de artistas sin recargar la página

#### Scenario: Top de álbumes

- **WHEN** hay 12 álbumes populares y se abre `/explore` a 1440 px
- **THEN** la pestaña Álbumes muestra los 12 en dos filas de seis, cada uno con su posición en cifras grandes y la carátula del mismo
  tamaño que las demás, sin desplazamiento

#### Scenario: Top de álbumes en el teléfono

- **WHEN** se abre `/explore` a 390 px
- **THEN** el top de álbumes es una fila que se desliza con el gesto táctil, con el siguiente disco asomando y sin desbordar la página

### Requirement: Sección Explorar por década

La vista `/explore` SHALL mostrar la sección **Explorar por década** (ancla `decadas`) justo después de "Explorar por
género", con una entrada por década que tiene álbumes, de la más reciente a la más antigua, en dos formas según el ancho. Desde
`lg` SHALL ser una **línea de tiempo**: una fila con una marca por década sobre una línea, cada una con el año de la década en
cifras grandes ("1990s"), un mosaico de hasta cuatro carátulas de discos de estudio de la década y su nombre como texto del enlace.
Por debajo de `lg` SHALL ser un **índice tipográfico**: los nombres de las décadas como enlaces de texto grande en dos columnas,
sin carátulas. Ninguna forma SHALL mostrar número de álbumes ni barra de tamaño. El nombre de la década SHALL ser el de su idioma: en español "Años 80" (de 1920 a
1990; con cuatro cifras en las décadas anteriores a 1920 y desde 2000, "Años 1910", "Años 2000", "Años 2020", para que "Años 10" no se
lea como los 2010 y dos décadas no compartan nombre) y en inglés "1980s". Una década sin discos de estudio con carátula SHALL mostrarse en la línea de tiempo sin
mosaico, solo con su marca y su nombre. Las décadas desde 1950 SHALL tener su propia entrada; las anteriores a 1950 SHALL
agruparse al final en una entrada "Antes de 1950" con un enlace de texto por cada una, visibles sin desplegar nada y sin cifras. Cada entrada SHALL enlazar a `/{locale}/explore?decada=`.
Las carátulas SHALL elegirse por la señal de calidad de las colecciones (valoración de la comunidad, premio y calendario, con
desempate por id) entre los discos de estudio con carátula de la década, de forma estable entre visitas, y SHALL calcularse una
vez y reutilizarse unas horas. La sección SHALL omitirse si no hay ninguna década con álbumes.

#### Scenario: Tarjeta de década con carátulas

- **WHEN** la década de 1990 tiene discos de estudio con carátula
- **THEN** su entrada de la línea de tiempo muestra "1990s" en grande y un mosaico de hasta cuatro de esas carátulas, se nombra "Años 90"
  (en inglés, "1990s"), sin número de álbumes ni barra, y lleva a `/explore?decada=1990`

#### Scenario: Nombre de la década en español

- **WHEN** se muestran las décadas de 1890, 1900, 1910, 1920, 1990, 2000 y 2020 en español
- **THEN** se llaman "Años 1890", "Años 1900", "Años 1910", "Años 20", "Años 90", "Años 2000" y "Años 2020"

#### Scenario: Más reciente primero

- **WHEN** se abre `/explore`
- **THEN** la línea de tiempo (y el índice en el teléfono) va de los años 2020 hacia atrás, con "Antes de 1950" al final

#### Scenario: Décadas anteriores a 1950

- **WHEN** hay álbumes de los 1890s a los 1940s
- **THEN** esas décadas no tienen entrada propia, sino que la entrada "Antes de 1950" enlaza a cada una con su nombre, sin
  desplegar nada y sin cifras

#### Scenario: Década sin carátulas

- **WHEN** una década tiene álbumes pero ninguno de estudio con carátula
- **THEN** su entrada se muestra sin mosaico, con su marca y su nombre, y sigue llevando a su listado

#### Scenario: Década sin álbumes

- **WHEN** una década no tiene ningún álbum con año
- **THEN** no tiene entrada en la línea de tiempo ni en el índice

#### Scenario: Carátulas estables

- **WHEN** se abre `/explore` dos veces sin que cambien los datos
- **THEN** cada década muestra las mismas carátulas

#### Scenario: Índice de décadas en el teléfono

- **WHEN** se abre `/explore` a 390 px
- **THEN** las décadas se ven como un índice de nombres en dos columnas, sin carátulas, con "Antes de 1950" y sus enlaces al final,
  y no hay línea de tiempo

### Requirement: Vista de década

El listado de una década (`/{locale}/explore?decada=<año>`) SHALL mostrar, en este orden: la miga de pan, la **cabecera de la
década** (requisito aparte), una fila **Año**, una fila **Género** y los filtros de tipo y orden sobre la rejilla. Cada fila SHALL
llevar un rótulo visible ("Año", "Género") que dice qué filtra, y todos sus chips SHALL filtrar esta misma lista sin salir de
Explorar. Los parámetros `anio`, `genero`, `tipo` y `orden` SHALL combinarse: elegir uno conserva los demás, salvo cambiar de
década, que conserva `genero`, `tipo` y `orden` y quita `anio`.

La fila **Año** SHALL ofrecer un primer chip "Toda la década" y un chip por cada año de la década con al menos un álbum ya
publicado (fecha de lanzamiento no posterior a hoy o, sin fecha, un año no posterior al actual), en orden cronológico; un año con
solo lanzamientos por salir SHALL NOT tener chip, aunque `?anio=` con ese año siga funcionando. Elegir un año SHALL filtrar con
`?anio=<año>` (título "Álbumes de <año>") y "Toda la década" SHALL quitarlo. Un `anio` que no sea un año de la década SHALL
ignorarse. Al final de la misma fila SHALL ir un menú **Otras décadas**, cerrado por defecto, que lista las demás décadas con álbumes
(nombradas como en "Sección Explorar por década") y marca la actual; en pantallas angostas el menú ocupa su propia línea bajo la fila.

La fila **Género** SHALL ofrecer un primer chip "Todos" y hasta 12 chips con los géneros de estilo con más álbumes de esa década (por
género efectivo, con herencia), con como mucho 3 de una misma familia para que una familia no ocupe la fila. Los chips SHALL mostrarse
ordenados por familia, en el orden de la taxonomía, y por tamaño dentro de cada familia (un género sin familia, al final), con el
nombre en el idioma activo y sin ninguna cifra. Elegir un género SHALL filtrar con `?genero=<slug>` los álbumes de la década con ese
género o un subgénero; "Todos" SHALL quitarlo. Si el género de la URL no está entre los 12, SHALL agregarse como chip marcado. La
fila SHALL omitirse si la década no tiene géneros y, en pantallas angostas, SHALL ser una sola línea desplazable. Con un género
elegido, bajo el título SHALL haber un enlace "Ir a la página de <género>" a `/{locale}/genre/<slug>?tab=albums&decada=<año>`.

Los títulos SHALL ser "Álbumes de los <década>" (en inglés "Albums from the <década>"), "Álbumes de <año>", "Álbumes de <género> de
los <década>" y "Álbumes de <género> de <año>", y la miga de pan SHALL tener un nivel por cada refinamiento (Explorar / década /
año / género), con el último sin enlace. En los chips de tipo, los que no tengan ningún álbum en el corte actual (década, año y
género) SHALL mostrarse deshabilitados, sin enlace; "Todos" y el tipo elegido SHALL permanecer activos. Si el listado queda vacío con
un género elegido, el estado vacío SHALL ofrecer "Quitar filtros" hacia la década sin refinamientos.

#### Scenario: Años de la década

- **WHEN** una persona abre `/es/explore?decada=1990`
- **THEN** ve una fila con el rótulo "Año" ("Toda la década", "1990" … "1999", marcado el primero) y otra con el rótulo "Género"
  ("Todos" y los géneros de la década), y el primer disco aparece sin otras filas de navegación en medio

#### Scenario: Elegir un año

- **WHEN** elige el chip "1994"
- **THEN** llega a `/explore?decada=1990&anio=1994`, el título dice "Álbumes de 1994", el listado trae solo discos de 1994 y el
  chip "1994" queda marcado

#### Scenario: Volver a toda la década

- **WHEN** estando en `?decada=1990&anio=1994` elige "Toda la década"
- **THEN** llega a `/explore?decada=1990` con los discos de los diez años

#### Scenario: Año que no es de la década

- **WHEN** la URL es `/explore?decada=1990&anio=1985` o `?decada=1990&anio=abc`
- **THEN** el listado muestra la década completa, como si no llevara `anio`

#### Scenario: Año con solo lanzamientos por salir

- **WHEN** en la década de 2020 el año 2027 solo tiene discos con fecha posterior a hoy
- **THEN** no hay chip "2027", y `/explore?decada=2020&anio=2027` sigue mostrando esos discos

#### Scenario: Géneros de la década

- **WHEN** una persona abre `/es/explore?decada=1990`
- **THEN** la fila "Género" muestra "Todos" y los géneros de esa década (por ejemplo "grunge" y "hip hop"), sin números, y elegir uno
  filtra esta misma lista sin salir de Explorar

#### Scenario: Géneros ordenados por familia

- **WHEN** una década tiene entre sus géneros más grandes ópera, sinfonía, pop, rock y jazz
- **THEN** la fila muestra primero los de Rock, luego Pop, luego Jazz y, al final, los de Clásica, y dentro de cada familia el más
  grande antes

#### Scenario: Una familia no ocupa la fila

- **WHEN** una década tiene más de tres géneros de una misma familia entre los más grandes (por ejemplo, óperas, sinfonías y
  música barroca además de otros géneros clásicos)
- **THEN** la fila muestra solo los tres más grandes de esa familia y completa con géneros de otras familias

#### Scenario: Elegir un género

- **WHEN** estando en `?decada=1980` elige el chip "hard rock"
- **THEN** llega a `/explore?decada=1980&genero=hard-rock`, el título dice "Álbumes de hard rock de los años 80", el listado trae solo
  discos de esa década con ese género o sus subgéneros, y el chip queda marcado

#### Scenario: Género y año a la vez

- **WHEN** estando en `?decada=1980&genero=hard-rock` elige el año 1985
- **THEN** llega a `/explore?decada=1980&anio=1985&genero=hard-rock`, el título dice "Álbumes de hard rock de 1985" y la miga muestra
  Explorar / Años 80 / 1985 / hard rock

#### Scenario: Quitar el género

- **WHEN** estando en `?decada=1980&anio=1985&genero=hard-rock` elige "Todos" en la fila Género
- **THEN** llega a `/explore?decada=1980&anio=1985`, conservando el año

#### Scenario: Género fuera de los 12

- **WHEN** la URL es `/explore?decada=1980&genero=shoegaze` y "shoegaze" no está entre los 12 géneros de la fila
- **THEN** la fila muestra además un chip "shoegaze" marcado, y el listado trae los discos de esa década con ese género

#### Scenario: Género con la década aplicada

- **WHEN** hay un género elegido en `?decada=1980&genero=hard-rock`
- **THEN** bajo el título hay un enlace "Ir a la página de hard rock" a `/genre/hard-rock?tab=albums&decada=1980`

#### Scenario: Género sin discos en la década

- **WHEN** la URL es `/explore?decada=1910&genero=hard-rock` y no hay discos de hard rock de esa década
- **THEN** el listado muestra el estado vacío con "Quitar filtros" hacia `/explore?decada=1910`

#### Scenario: Selector de décadas plegado

- **WHEN** una persona abre el menú "Otras décadas" al final de la fila Año
- **THEN** ve las demás décadas con álbumes con su nombre ("Años 70", "Años 90", …), con la actual marcada, y el menú estaba cerrado
  por defecto

#### Scenario: Cambio de década

- **WHEN** estando en `?decada=1990&anio=1994&genero=pop&tipo=studio` elige los años 2000 en "Otras décadas"
- **THEN** llega a `/explore?decada=2000&genero=pop&tipo=studio`, conservando el género y el tipo y quitando el año

#### Scenario: Tipos sin discos

- **WHEN** la década de 1910 solo tiene dos sencillos
- **THEN** los chips "De estudio", "Compilaciones" y "Directos y otros" aparecen deshabilitados, sin enlace, y "Todos" y "Singles y EPs"
  siguen activos

#### Scenario: Década con pocos años

- **WHEN** la década de 1910 solo tiene álbumes en dos años
- **THEN** la fila de años muestra "Toda la década" y esos dos años

### Requirement: Cabecera de la vista de década

La vista de década SHALL abrir con una cabecera que dice qué se está viendo: el título y, a la derecha en pantallas anchas, un mosaico
2×2 con las mismas carátulas de la tarjeta de esa década en `/explore` (misma selección, sin consulta propia). Bajo el título SHALL NOT
haber una línea de texto explicativa. El mosaico SHALL ser decorativo (sin texto alternativo), SHALL omitirse en pantallas angostas y cuando la década no tiene
carátulas, y SHALL NOT mostrar cifras.

#### Scenario: Cabecera sin texto explicativo

- **WHEN** una persona abre `/es/explore?decada=1980`
- **THEN** bajo el título "Álbumes de los años 80" no hay una línea de texto: siguen directamente las filas de filtros

#### Scenario: Mosaico de la época

- **WHEN** la década de 1980 tiene discos de estudio con carátula
- **THEN** la cabecera muestra a la derecha el mismo mosaico de cuatro carátulas que su tarjeta de la portada, sin texto alternativo ni
  cifras

#### Scenario: Década sin carátulas o pantalla angosta

- **WHEN** la década no tiene discos de estudio con carátula, o la pantalla es angosta
- **THEN** la cabecera no muestra el mosaico y el título ocupa todo el ancho

### Requirement: Sección Salón de la Fama de Explorar

La sección Salón de la Fama de `/explore` (ancla `salon-de-la-fama`) SHALL mostrar, bajo un encabezado,
**una tarjeta compacta por salón de la fama** con al menos una clase cerrada: tarjetas horizontales lado a lado (dos columnas desde
`md`, una sobre otra por debajo), cada una con una tira de cuatro carátulas de las incorporaciones de su última clase (primero las que
tienen disco en el catálogo; las canciones, con la carátula de su disco ancla) y, al lado, el nombre del salón y el año de esa clase,
con el fondo teñido por la primera carátula. Cada tarjeta SHALL abrir la clase más reciente del salón en `/hall-of-fame`. La sección SHALL ofrecer un enlace "Ver todos" al índice `/hall-of-fame` y SHALL
omitirse por completo sin clases cerradas. El encabezado SHALL decir "Salón de la Fama" con un solo salón y "Salones de la Fama" con más
de uno, igual que la entrada de la navegación rápida. SHALL NOT mostrar descripciones del sitio de la organización ni su logo, ni listar
las incorporaciones de la clase (eso es de la página de la clase).

#### Scenario: Última clase

- **WHEN** el Grammy Hall of Fame tiene cargadas sus cinco clases (2020, 2021, 2024, 2025 y 2026)
- **THEN** su tarjeta muestra "2026" y cuatro carátulas de las incorporaciones de esa clase, y abre `/es/hall-of-fame/grammy-hall-of-fame/2026`

#### Scenario: Incorporación sin ficha

- **WHEN** una incorporación de la clase no se pudo enlazar al catálogo y hay otras con disco
- **THEN** la tarjeta usa las carátulas de las que sí tienen disco, y la incorporación sin ficha se ve como texto, sin enlace, en la página de la clase

#### Scenario: Una tarjeta por salón

- **WHEN** el Grammy Hall of Fame (clase 2026) y el National Recording Registry (clase 2026) tienen clases cerradas
- **THEN** la sección, inmediatamente después de Premios, muestra el encabezado "Salones de la Fama" y dos tarjetas compactas lado a
  lado, cada una con su nombre, "2026" y una tira de cuatro carátulas

#### Scenario: Un solo salón

- **WHEN** solo el Grammy Hall of Fame tiene clases cerradas
- **THEN** el encabezado y la entrada de la navegación rápida dicen "Salón de la Fama" y la sección muestra una tarjeta

#### Scenario: Abrir la clase

- **WHEN** una persona abre la tarjeta del Registry
- **THEN** llega a `/es/hall-of-fame/national-recording-registry/2026`, con todas las incorporaciones de la clase

#### Scenario: Canción de la clase

- **WHEN** una de las carátulas es de una canción cuyo disco ancla está en el catálogo
- **THEN** la tarjeta muestra la carátula de ese disco

#### Scenario: Ver todos

- **WHEN** una persona abre "Ver todos" de la sección
- **THEN** llega al índice `/es/hall-of-fame`, donde cada salón aparece con su última clase y todas sus clases

#### Scenario: Sin clases

- **WHEN** ningún salón de la fama tiene una clase cerrada cargada
- **THEN** `/explore` no renderiza la sección ni un mensaje de vacío

### Requirement: Exploración por década y por género con retratos

La vista `/explore` SHALL ofrecer navegación por **década** (derivada de
`release_group.first_release_year`), por **familia** de géneros y por **género** (derivados de
los géneros efectivos de cada álbum, ver capability `genre-seeds`). La sección de géneros (ancla
`generos`) SHALL mostrar las familias con álbumes en dos bloques, cada uno con su título. El bloque **Por sonido** SHALL mostrar **todas** las familias
de sonido con álbumes, en el orden de la taxonomía, como tarjetas con la foto de un artista y el nombre de la familia encima, en filas de tamaño
decreciente. El bloque **Por escena** SHALL mostrar con detalle hasta **cuatro escenas**, las de más
artistas, en el orden de la taxonomía: las fotos de hasta tres artistas, su nombre, hasta tres artistas y hasta tres géneros de la escena; las
escenas restantes SHALL ir debajo en un **índice tipográfico**: una lista de enlaces de texto con solo el nombre, en columnas, sin desplegable y
siempre visible. Las **otras formas** SHALL ir al final, en una línea aparte. Un bloque sin familias SHALL omitirse con su
título, y una escena SHALL NOT aparecer en el bloque de sonido.
Los artistas de cada familia SHALL salir primero de una **lista elegida a mano**, con varios candidatos en orden, y después de un **orden
automático** entre los que tienen un género de la familia entre sus 3 primeros de estilo, empezando por los que la tienen en el primero. Una foto
SHALL mostrarse solo si tiene autor, licencia y archivo de origen y no está bloqueada. Un artista SHALL NOT representar a dos familias de sonido. Los
artistas nombrados en una escena SHALL seguir el orden de sus fotos. La sección SHALL ofrecer, en un desplegable al final, el autor y la licencia de cada foto
mostrada, con enlace al archivo. La línea de géneros
SHALL omitirse si la escena tiene uno solo entre sus artistas. Una familia sin álbumes SHALL NOT aparecer en ningún bloque. Una **escena** SHALL aparecer
solo si al menos 5 artistas tienen un género suyo entre sus 3 primeros géneros de estilo; su listado SHALL poder abrirse por su
dirección aunque no aparezca. Una familia de sonido sin ninguna foto
utilizable SHALL mostrarse como tarjeta plana con su nombre, y una escena sin fotos, con su nombre, artistas y géneros. Ningún bloque SHALL mostrar número de álbumes ni de artistas, ni barra de tamaño: el conteo dice qué se
ha explorado, no cuánto pesa la familia. Cada
familia, en cualquier bloque, SHALL enlazar a `/{locale}/explore?familia=<clave>`. Las décadas se describen en
"Sección Explorar por década". Al elegir una década,
una familia o un género, el sistema SHALL mostrar
un listado paginado de álbumes de ese corte en `/{locale}/explore` acotado por un parámetro de
consulta (`?decada=`, `?familia=<clave>` o `?genero=<slug>`), con prioridad `decada` > `familia` > `genero`.
La década es un corte que se **refina**: el año (`?anio=`) y el género (`?genero=`) acotan el listado de la
década y no son cortes aparte, de modo que `?decada=1980&genero=hard-rock` lista los álbumes de hard rock (y
sus subgéneros) de los años 80. Fuera de la década, familia y género siguen siendo cortes que se aplican **de
uno en uno**, y una `familia` junto a una `decada` SHALL ignorarse. El listado por familia SHALL incluir los álbumes con
algún género efectivo de la familia; el listado por género SHALL incluir los álbumes con ese género
o con cualquiera de sus subgéneros. Una familia o un slug desconocido SHALL mostrar el estado vacío.
El listado SHALL ordenarse de forma determinista. El orden por defecto, llamado **"Destacados"**
(no "Mejor valorados"), SHALL ser, en este orden de prioridad: los lanzamientos con fecha posterior a
hoy al final; luego los discos **sin carátula confirmada** (comprobada y ausente, o retirada) después de
los demás —un disco cuya carátula aún no se comprobó no se mueve—; luego la valoración agregada del álbum cuando alcanza `MIN_RATINGS_PER_ALBUM`; luego
el premio (ganador antes que nominado); luego los discos de estudio antes que el resto de tipos;
luego los de carátula ya resuelta; luego `first_release_year` descendente, con desempate estable por
identificador. Cuando el listado ya está acotado a una década (o a un año), el año SHALL NOT desempatar:
el orden pasa de la carátula resuelta directamente al identificador, para que la grilla no se llene del
último año del período. Los álbumes sin año conocido SHALL NOT aparecer en un listado por década.

#### Scenario: Listado por década

- **WHEN** una persona elige la década de 1990 en `/explore`
- **THEN** ve un listado paginado de álbumes cuyo `first_release_year` cae en 1990–1999,
  con orden determinista

#### Scenario: Discos sin carátula al final de "Destacados"

- **WHEN** el listado incluye un disco valorado cuya carátula se comprobó y no existe, y discos sin valorar con carátula
- **THEN** en el orden "Destacados" los discos con carátula (o aún sin comprobar) aparecen antes que el disco sin carátula

#### Scenario: Listado por género

- **WHEN** una persona elige un género en `/explore`
- **THEN** ve un listado paginado de álbumes etiquetados con ese género, con orden
  determinista

#### Scenario: Un corte a la vez

- **WHEN** la URL incluye tanto `decada` como `familia`
- **THEN** el sistema aplica la década y descarta la familia (la década es el corte prioritario) y
  compone el listado sin combinarlos

#### Scenario: Década con género

- **WHEN** la URL es `/explore?decada=1980&genero=hard-rock`
- **THEN** el listado trae los álbumes de los años 80 que tienen "hard rock" o alguno de sus subgéneros, con el mismo orden
  determinista y la paginación de siempre

#### Scenario: Década con año

- **WHEN** la URL es `/explore?decada=1990&anio=1994`
- **THEN** el sistema aplica el corte de la década de 1990 refinado al año 1994, sin tratarlo como un segundo corte

#### Scenario: Álbum sin año en el browse por década

- **WHEN** un álbum no tiene `first_release_year`
- **THEN** no aparece en ningún listado por década, pero sigue siendo alcanzable por
  género, novedades y búsqueda

#### Scenario: Listado por familia

- **WHEN** una persona elige la familia Latina en `/explore`
- **THEN** ve los álbumes con algún género efectivo de Latina, incluidos los de "latin pop" y
  "trap latino"

#### Scenario: Género con subgéneros

- **WHEN** una persona abre `/explore?genero=rock`
- **THEN** el listado incluye los álbumes de "rock" y los de sus subgéneros, como "shoegaze"

#### Scenario: Álbum con género heredado

- **WHEN** un álbum no tiene géneros propios y su artista principal tiene "shoegaze"
- **THEN** el álbum aparece en el listado de "shoegaze"

#### Scenario: Clave desconocida

- **WHEN** la URL es `/explore?familia=inexistente`
- **THEN** la vista muestra el estado vacío del listado

#### Scenario: Sonido con artista elegido

- **WHEN** el primer candidato de Jazz está en la base con una foto utilizable
- **THEN** la tarjeta de Jazz muestra su foto con el nombre de la familia, sin cifras, y lleva a `/explore?familia=jazz`

#### Scenario: Elegido sin foto

- **WHEN** el primer candidato de una familia no está en la base o no tiene foto utilizable, y el segundo sí
- **THEN** la tarjeta muestra al segundo

#### Scenario: Ningún elegido disponible

- **WHEN** ningún candidato de una familia tiene foto utilizable y otros artistas de la familia sí
- **THEN** la tarjeta muestra al primero del orden automático

#### Scenario: Foto bloqueada

- **WHEN** la foto de un artista fue retirada
- **THEN** la sección no la muestra ni la nombra en los créditos en cuanto vence la caché, que dura como máximo 1 hora

#### Scenario: Familia sin fotos

- **WHEN** una familia de sonido tiene álbumes y ninguno de sus artistas tiene foto utilizable
- **THEN** su tarjeta es plana, con el nombre de la familia, y lleva a su listado

#### Scenario: Sin repetir artista entre sonidos

- **WHEN** un mismo artista es el mejor candidato de dos familias de sonido
- **THEN** representa solo a una, y la otra muestra a su siguiente candidato

#### Scenario: Retratos estables

- **WHEN** se abre `/explore` dos veces sin que cambien los datos
- **THEN** cada familia muestra a los mismos artistas

#### Scenario: Todas las familias

- **WHEN** las 15 familias de sonido, las 13 escenas y las 2 de otras formas tienen álbumes, y cada escena llega a 5 artistas
- **THEN** el bloque Por sonido muestra 15 tarjetas en filas de 4, 5 y 6 en el orden de la taxonomía, empezando por Rock, Metal, Punk y hardcore y
  Pop; el bloque Por escena muestra 4 escenas con detalle y 9 en su índice; y Religiosa y Palabra y escena van en la línea de otras formas

#### Scenario: Índice de escenas sin cifras

- **WHEN** hay más de cuatro escenas que mostrar
- **THEN** cada entrada del índice es un enlace con solo el nombre de la escena hacia `/explore?familia=<clave>`, visible sin pulsar nada, también
  sin JavaScript

#### Scenario: Escena con pocos artistas

- **WHEN** la escena África tiene álbumes, pero solo 2 artistas la tienen entre sus 3 primeros géneros
- **THEN** no aparece en la sección de géneros, y `/explore?familia=african` muestra sus álbumes

#### Scenario: Género secundario no cuenta para la escena

- **WHEN** un artista tiene un género de una escena en el quinto lugar de sus géneros
- **THEN** ese artista no cuenta para el mínimo de la escena

#### Scenario: Familia retirada

- **WHEN** la URL es `/explore?familia=world`
- **THEN** la vista muestra el estado vacío del listado

#### Scenario: Familia de sonido sin álbumes

- **WHEN** la familia Punk y hardcore no tiene álbumes
- **THEN** no aparece, y las siguientes ocupan su lugar en el mismo orden

#### Scenario: Pocas familias

- **WHEN** solo cinco familias de sonido y una escena tienen álbumes que mostrar
- **THEN** los cinco sonidos se reparten sin dejar una fila con una sola tarjeta, y la escena va en su bloque

#### Scenario: Escena con detalle

- **WHEN** Latina es una de las cuatro escenas con más artistas y tres de los suyos tienen foto
- **THEN** muestra las tres fotos, su nombre, esos tres artistas y sus géneros principales, y toda la tarjeta lleva a `/explore?familia=latin`

#### Scenario: Género secundario no encabeza la escena

- **WHEN** la escena no tiene artistas elegidos disponibles, un artista con muchos discos la tiene solo en tercer lugar, y otros tres en el primero
- **THEN** la escena nombra a esos otros tres

#### Scenario: Escena con menos de tres fotos

- **WHEN** solo un artista de la escena tiene foto utilizable
- **THEN** la escena muestra esa foto, nombra primero a ese artista y completa los nombres con los siguientes

#### Scenario: Créditos de las fotos

- **WHEN** la sección muestra fotos
- **THEN** «Créditos de las fotos» lista a cada artista mostrado una sola vez, con el autor y la licencia de su foto y el enlace al archivo

#### Scenario: Escena con un solo género

- **WHEN** todos los artistas de K-pop y Corea que cuentan tienen solo "k-pop" de esa escena
- **THEN** la escena muestra sus artistas y no la línea de géneros

#### Scenario: Sin escenas que mostrar

- **WHEN** ninguna escena llega a 5 artistas
- **THEN** la sección no muestra el bloque Por escena ni su título

#### Scenario: Retratos no disponibles

- **WHEN** falla la lectura de los retratos
- **THEN** los sonidos se muestran como tarjetas planas y las escenas con los datos que haya, y todos siguen llevando a su listado

#### Scenario: Estudio antes que sencillos en el orden por defecto

- **WHEN** se abre un listado sin elegir orden ni tipo y hay discos de estudio y sencillos sin valoraciones ni premios
- **THEN** los discos de estudio aparecen antes que los sencillos, las recopilaciones y los directos

#### Scenario: Lanzamientos futuros al final

- **WHEN** un disco tiene fecha de lanzamiento posterior a hoy
- **THEN** en el orden por defecto aparece después de los ya publicados, aunque su año sea el más reciente

#### Scenario: Valoración y premio mandan

- **WHEN** un disco alcanza `MIN_RATINGS_PER_ALBUM` valoraciones o ganó un premio
- **THEN** aparece antes que los discos sin valoración ni premio, y el de mayor promedio antes que el de menor

#### Scenario: El año no desempata dentro de una década

- **WHEN** se abre el listado de una década sin elegir orden y ninguno de sus discos tiene valoraciones ni premios
- **THEN** los discos de distintos años de la década aparecen mezclados en un orden estable, y la primera página no contiene
  solo discos del último año

