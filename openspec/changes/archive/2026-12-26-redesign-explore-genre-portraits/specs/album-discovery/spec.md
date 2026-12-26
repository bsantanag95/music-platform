## REMOVED Requirements

### Requirement: Exploración por década y por género

**Reason**: las tarjetas de género dejan de llevar un mosaico de carátulas y el índice de sonidos desaparece, con lo que varios de sus
escenarios ya no aplican.

**Migration**: lo reemplaza «Exploración por década y por género con retratos», que conserva todo lo demás.

## ADDED Requirements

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
