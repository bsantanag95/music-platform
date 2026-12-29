## MODIFIED Requirements

### Requirement: Navegación rápida de Explorar

La vista `/explore` SHALL mostrar, después del cruce de género y década, una fila de enlaces ("En esta página") con un enlace por cada
sección que se renderiza, en el mismo orden de la página, cada uno hacia el ancla de su sección: `generos` (el
cruce), `escenas`, `colecciones`, `popular`, `mejor-valorados`, `lanzamientos`, `premios` y `salon-de-la-fama`. El ancla anterior `decadas` SHALL
seguir llevando al cruce. La fila SHALL NOT
enlazar a una sección omitida y SHALL omitirse por completo cuando se rendericen menos de 4 secciones. La fila SHALL
quedar fija bajo la cabecera global mientras se recorre la portada, sin tapar el título de la sección a la que se salta, y SHALL
marcar como actual (`aria-current`) el enlace de la sección que está a la vista. Sin JavaScript, la fila SHALL seguir funcionando como
enlaces a las anclas, sin sección marcada. En pantallas angostas la fila SHALL desplazarse en horizontal y SHALL mantener visible el
enlace marcado. Las etiquetas SHALL ser cortas y estar en el locale activo.

#### Scenario: Fila con todas las secciones

- **WHEN** `/es/explore` renderiza las 8 secciones
- **THEN** la fila muestra "Género y década, Escenas, Colecciones, Popular, Mejor valorados, Lanzamientos, Premios, Salón de la Fama",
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

- **WHEN** una persona baja hasta la sección Colecciones
- **THEN** la fila sigue visible bajo la cabecera global y el enlace "Colecciones" está marcado como actual

#### Scenario: Sin JavaScript

- **WHEN** la portada de Explorar se carga sin JavaScript
- **THEN** la fila muestra los enlaces a las anclas y ninguno aparece marcado

#### Scenario: Ancla anterior de décadas

- **WHEN** una persona abre un enlace guardado a `/explore#decadas`
- **THEN** la página se sitúa en el cruce de género y década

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
y marca la actual; en pantallas angostas el menú ocupa su propia línea bajo la fila. El nombre de una década SHALL ser el de su idioma: en español
"Años 80" (de 1920 a 1990; con cuatro cifras en las décadas anteriores a 1920 y desde 2000, "Años 1910", "Años 2000", "Años 2020", para que "Años 10"
no se lea como los 2010 y dos décadas no compartan nombre) y en inglés "1980s".

La fila **Género** SHALL ofrecer un primer chip "Todos" y hasta 12 chips con los géneros de estilo con más álbumes de esa década (por
género efectivo, con herencia), con como mucho 3 de una misma familia para que una familia no ocupe la fila. Los chips SHALL mostrarse
ordenados por familia, en el orden de la taxonomía, y por tamaño dentro de cada familia (un género sin familia, al final), con el
nombre en el idioma activo y sin ninguna cifra. Elegir un género SHALL filtrar con `?genero=<slug>` los álbumes de la década con ese
género o un subgénero; "Todos" SHALL quitarlo. Con `?familia=<clave>` y sin género elegido, SHALL filtrar los álbumes de la década con algún género efectivo
de esa familia y ofrecer en el filtro Género la opción "Todo <familia>", marcada; elegir un género SHALL sustituir a la familia y "Todos" SHALL quitarla. Si el género de la URL no está entre los 12, SHALL agregarse como chip marcado. La
fila SHALL omitirse si la década no tiene géneros y, en pantallas angostas, SHALL ser una sola línea desplazable. Con un género
elegido, bajo el título SHALL haber un enlace "Ir a la página de <género>" a `/{locale}/genre/<slug>?tab=albums&decada=<año>`.

Con una familia, los títulos SHALL ser "Álbumes de <familia> de los <década>" y "Álbumes de <familia> de <año>", y cambiar de década o de año SHALL
conservarla. En los demás casos, los títulos SHALL ser "Álbumes de los <década>" (en inglés "Albums from the <década>"), "Álbumes de <año>", "Álbumes de <género> de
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

#### Scenario: Década refinada por familia

- **WHEN** se abre `/es/explore?familia=rock&decada=1970`
- **THEN** el título es "Álbumes de Rock de los años 70", el filtro Género marca "Todo Rock" y la miga de pan es Explorar / Años 70 / Rock

#### Scenario: Nombre de la década en español

- **WHEN** se nombran las décadas de 1890, 1900, 1910, 1920, 1990, 2000 y 2020 en español
- **THEN** se llaman "Años 1890", "Años 1900", "Años 1910", "Años 20", "Años 90", "Años 2000" y "Años 2020"

#### Scenario: De la familia a un género

- **WHEN** en ese listado la persona elige "hard rock" en el filtro Género
- **THEN** llega a `/explore?decada=1970&genero=hard-rock`, sin la familia

## REMOVED Requirements

### Requirement: Sección Explorar por década

**Reason**: la sección repetía, en otra parte de la página, un eje que ahora se elige junto al género en el cruce.

**Migration**: las décadas se eligen en el cruce de género y década (capacidad `explore-cross`), que enlaza las
anteriores a 1950 y recibe el ancla `#decadas`. La regla de los nombres por idioma pasa a "Vista de década". Las vistas `/explore?decada=` siguen igual.

### Requirement: Superficie de descubrimiento de álbumes

**Reason**: la portada abre ahora con el cruce y las escenas, así que los escenarios que ponían Colecciones primero y la comunidad antes que las décadas ya no valen.

**Migration**: el resto de la regla sigue, con los mismos escenarios, en "Portada de Explorar con el catálogo primero".

### Requirement: Exploración por década y por género con retratos

**Reason**: la portada deja el muro «Por sonido» y el listado admite familia y década a la vez, así que los escenarios del muro y el de un solo corte ya no valen.

**Migration**: el resto de la regla sigue, con los mismos escenarios, en "Exploración por década, género y familia".

## ADDED Requirements

### Requirement: Portada de Explorar con el catálogo primero

El sistema SHALL exponer una vista pública en `/{locale}/explore` para los locales
soportados, accesible con y sin sesión, que presenta el descubrimiento de álbumes. La vista
SHALL componer, en este orden, las secciones que tengan contenido:

1. Cruce de género y década (capacidad `explore-cross`)
2. Escenas
3. Colecciones
4. Popular ahora
5. Mejor valorados de la comunidad
6. Lanzamientos (Novedades y Próximos lanzamientos)
7. Premios
8. Salón de la Fama

Colecciones SHALL ser **una sola sección**, con un único orden, un único tope y un único enlace "Ver todas" a la
página de colecciones: la vista SHALL NOT separar las colecciones curadas de las generadas por plantilla, porque la
forma en que se mantiene una colección no es información para quien mira. El catálogo SHALL ir antes que los rankings: el
cruce y las escenas abren la página. Novedades y Próximos lanzamientos SHALL ser **las dos partes de una sola sección Lanzamientos** (ancla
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

#### Scenario: Lanzamientos en una sola sección

- **WHEN** hay novedades y próximos lanzamientos
- **THEN** `/explore` muestra una sola sección Lanzamientos, después de Mejor valorados, con Novedades y Próximos
  lanzamientos como sus dos partes

#### Scenario: El catálogo abre la página

- **WHEN** `/explore` renderiza todas sus secciones
- **THEN** el cruce de género y década es la primera y Escenas la segunda, antes de Colecciones, Popular ahora y Mejor valorados

#### Scenario: La comunidad después de Colecciones

- **WHEN** `/explore` renderiza Colecciones, Popular ahora y Mejor valorados
- **THEN** Popular ahora va justo después de Colecciones, y Mejor valorados justo después de Popular ahora

### Requirement: Exploración por década, género y familia

La vista `/explore` SHALL ofrecer navegación por **década** (derivada de
`release_group.first_release_year`), por **familia** de géneros y por **género** (derivados de
los géneros efectivos de cada álbum, ver capability `genre-seeds`). Las familias de sonido SHALL ofrecerse en
el cruce de género y década (capacidad `explore-cross`), cada una con la foto de un artista. La sección **Escenas** (ancla `escenas`) SHALL mostrar las
escenas y las otras formas. La sección SHALL mostrar con detalle hasta **cuatro escenas**, las de más
artistas, en el orden de la taxonomía: las fotos de hasta tres artistas, su nombre, hasta tres artistas y hasta tres géneros de la escena; las
escenas restantes SHALL ir debajo en un **índice tipográfico**: una lista de enlaces de texto con solo el nombre, en columnas, sin desplegable y
siempre visible. Las **otras formas** SHALL ir al final, en una línea aparte. La sección SHALL omitirse si no hay
escenas ni otras formas, y una escena SHALL NOT aparecer entre los sonidos del cruce.
Los artistas de cada familia SHALL salir primero de una **lista elegida a mano**, con varios candidatos en orden, y después de un **orden
automático** entre los que tienen un género de la familia entre sus 3 primeros de estilo, empezando por los que la tienen en el primero. Una foto
SHALL mostrarse solo si tiene autor, licencia y archivo de origen y no está bloqueada. Un artista SHALL NOT representar a dos familias de sonido. Los
artistas nombrados en una escena SHALL seguir el orden de sus fotos. La sección SHALL ofrecer, en un desplegable al final, el autor y la licencia de cada foto
mostrada, con enlace al archivo. La línea de géneros
SHALL omitirse si la escena tiene uno solo entre sus artistas. Una familia sin álbumes SHALL NOT aparecer. Una **escena** SHALL aparecer
solo si al menos 5 artistas tienen un género suyo entre sus 3 primeros géneros de estilo; su listado SHALL poder abrirse por su
dirección aunque no aparezca. Una familia de sonido sin ninguna foto
utilizable SHALL mostrarse en el cruce con su nombre sobre un fondo plano, y una escena sin fotos, con su nombre, artistas y géneros. Ni el cruce ni Escenas SHALL mostrar número de álbumes ni de artistas, ni barra de tamaño: el conteo dice qué se
ha explorado, no cuánto pesa la familia. Cada
escena y cada una de las otras formas SHALL enlazar a `/{locale}/explore?familia=<clave>`. Al elegir una década,
una familia o un género, el sistema SHALL mostrar
un listado paginado de álbumes de ese corte en `/{locale}/explore` acotado por un parámetro de
consulta (`?decada=`, `?familia=<clave>` o `?genero=<slug>`), con prioridad `decada` > `familia` > `genero`.
La década es un corte que se **refina**: el año (`?anio=`), la familia (`?familia=`) y el género (`?genero=`) acotan el listado de la
década y no son cortes aparte, de modo que `?decada=1980&genero=hard-rock` lista los álbumes de hard rock (y
sus subgéneros) de los años 80. Fuera de la década, familia y género siguen siendo cortes que se aplican **de
uno en uno**. Junto a una década, `genero` SHALL mandar sobre `familia`, y una familia desconocida SHALL ignorarse. El listado por familia SHALL incluir los álbumes con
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
- **THEN** Jazz aparece en el selector del cruce con su foto y su nombre, sin cifras

#### Scenario: Elegido sin foto

- **WHEN** el primer candidato de una familia no está en la base o no tiene foto utilizable, y el segundo sí
- **THEN** la familia muestra al segundo

#### Scenario: Ningún elegido disponible

- **WHEN** ningún candidato de una familia tiene foto utilizable y otros artistas de la familia sí
- **THEN** la familia muestra al primero del orden automático

#### Scenario: Foto bloqueada

- **WHEN** la foto de un artista fue retirada
- **THEN** la sección no la muestra ni la nombra en los créditos en cuanto vence la caché, que dura como máximo 1 hora

#### Scenario: Familia sin fotos

- **WHEN** una familia de sonido tiene álbumes y ninguno de sus artistas tiene foto utilizable
- **THEN** aparece en el selector del cruce con su nombre sobre un fondo plano y puede elegirse

#### Scenario: Sin repetir artista entre sonidos

- **WHEN** un mismo artista es el mejor candidato de dos familias de sonido
- **THEN** representa solo a una, y la otra muestra a su siguiente candidato

#### Scenario: Retratos estables

- **WHEN** se abre `/explore` dos veces sin que cambien los datos
- **THEN** cada familia muestra a los mismos artistas

#### Scenario: Índice de escenas sin cifras

- **WHEN** hay más de cuatro escenas que mostrar
- **THEN** cada entrada del índice es un enlace con solo el nombre de la escena hacia `/explore?familia=<clave>`, visible sin pulsar nada, también
  sin JavaScript

#### Scenario: Escena con pocos artistas

- **WHEN** la escena África tiene álbumes, pero solo 2 artistas la tienen entre sus 3 primeros géneros
- **THEN** no aparece en la sección Escenas, y `/explore?familia=african` muestra sus álbumes

#### Scenario: Género secundario no cuenta para la escena

- **WHEN** un artista tiene un género de una escena en el quinto lugar de sus géneros
- **THEN** ese artista no cuenta para el mínimo de la escena

#### Scenario: Familia retirada

- **WHEN** la URL es `/explore?familia=world`
- **THEN** la vista muestra el estado vacío del listado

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

- **WHEN** la sección Escenas muestra fotos
- **THEN** «Créditos de las fotos» lista a cada artista mostrado una sola vez, con el autor y la licencia de su foto y el enlace al archivo

#### Scenario: Escena con un solo género

- **WHEN** todos los artistas de K-pop y Corea que cuentan tienen solo "k-pop" de esa escena
- **THEN** la escena muestra sus artistas y no la línea de géneros

#### Scenario: Retratos no disponibles

- **WHEN** falla la lectura de los retratos
- **THEN** los sonidos se muestran sin foto y pueden elegirse, y las escenas se muestran con los datos que haya y llevan a su listado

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

#### Scenario: Familia y década

- **WHEN** la URL es `/explore?familia=rock&decada=1970`
- **THEN** el listado trae los álbumes de los años 70 con algún género efectivo de Rock, con el orden determinista y la paginación de siempre

#### Scenario: Género y familia con década

- **WHEN** la URL es `/explore?decada=1980&familia=rock&genero=hard-rock`
- **THEN** el listado aplica el género y descarta la familia

#### Scenario: Familia desconocida con década

- **WHEN** la URL es `/explore?decada=1980&familia=inexistente`
- **THEN** el listado muestra la década completa

#### Scenario: Sección Escenas

- **WHEN** 13 escenas llegan a 5 artistas y las 2 otras formas tienen álbumes
- **THEN** la sección muestra 4 escenas con detalle, 9 en su índice, y Religiosa y Palabra y escena en la línea de otras formas

#### Scenario: Sin escenas ni otras formas

- **WHEN** ninguna escena llega a 5 artistas y las otras formas no tienen álbumes
- **THEN** la sección Escenas no se renderiza
