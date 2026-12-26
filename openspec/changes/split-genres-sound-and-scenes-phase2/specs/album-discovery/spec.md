## MODIFIED Requirements

### Requirement: Exploración por década y por género

La vista `/explore` SHALL ofrecer navegación por **década** (derivada de
`release_group.first_release_year`), por **familia** de géneros y por **género** (derivados de
los géneros efectivos de cada álbum, ver capability `genre-seeds`). La sección de géneros (ancla
`generos`) SHALL mostrar las familias con álbumes en dos bloques, cada uno con su título. El bloque **Por sonido** SHALL mostrar las **seis
primeras familias de sonido** con álbumes, en el orden de la taxonomía, como tarjetas grandes, y las demás de sonido en un **índice
tipográfico**: una lista de enlaces de texto con el nombre de cada familia, en columnas (dos en el teléfono, tres en escritorio), sin
carátulas, sin desplegable y siempre visible. El bloque **Por escena** SHALL mostrar con detalle hasta **cuatro escenas**, las de más
artistas, en el orden de la taxonomía: su nombre en grande, hasta tres artistas y hasta tres géneros de la escena; las escenas restantes
SHALL ir en un índice tipográfico debajo. Las **otras formas** SHALL ir al final, en una línea aparte. Un bloque sin familias SHALL omitirse con su
título, y una escena SHALL NOT aparecer en el bloque de sonido.
Los artistas de una escena SHALL ser de los que cuentan para ella, primero los que la tienen en su primer género de estilo; la línea de géneros
SHALL omitirse si la escena tiene uno solo entre sus artistas. Una familia sin álbumes SHALL NOT aparecer en ningún bloque. Una **escena** SHALL aparecer
solo si al menos 5 artistas tienen un género suyo entre sus 3 primeros géneros de estilo; su listado SHALL poder abrirse por su
dirección aunque no aparezca. Cada tarjeta grande
SHALL ser visual: un mosaico de hasta cuatro carátulas de discos de estudio de la familia con el nombre de la
familia encima. Una familia de las seis sin carátulas disponibles SHALL mostrarse como tarjeta plana con su
nombre. Ningún bloque SHALL mostrar número de álbumes ni de artistas, ni barra de tamaño: el conteo dice qué se
ha explorado, no cuánto pesa la familia. Con seis o menos familias de sonido con álbumes, su índice SHALL omitirse. Cada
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

#### Scenario: Tarjeta de familia con carátulas

- **WHEN** una de las seis primeras familias de sonido tiene discos de estudio con carátula
- **THEN** su tarjeta grande muestra un mosaico de hasta cuatro de esas carátulas con el nombre de la familia, sin número de
  álbumes ni barra

#### Scenario: Familia sin carátulas

- **WHEN** una de las seis primeras familias de sonido tiene álbumes pero ninguno de estudio con carátula
- **THEN** su tarjeta grande se muestra plana con el nombre de la familia y sigue llevando a su listado

#### Scenario: Sin repetir discos entre familias

- **WHEN** dos de las seis familias en grande comparten discos entre sus mejores candidatos
- **THEN** cada disco aparece en la tarjeta de una sola familia, salvo el relleno de una familia que de otro modo quedaría con
  menos de dos carátulas

#### Scenario: Carátulas estables

- **WHEN** se abre `/explore` dos veces sin que cambien los datos
- **THEN** cada familia en grande muestra las mismas carátulas, elegidas por la señal de calidad y con desempate por id

#### Scenario: Seis familias en grande

- **WHEN** las 15 familias de sonido, las 13 escenas y las 2 de otras formas tienen álbumes, y cada escena llega a 5 artistas
- **THEN** el bloque Por sonido muestra en grande Rock, Metal, Punk y hardcore, Pop, Electrónica y Hip hop, en ese orden, y los otros 9
  sonidos en su índice; el bloque Por escena muestra 4 escenas con detalle y 9 en su índice; y Religiosa y Palabra y escena van en la
  línea de otras formas

#### Scenario: Índice sin cifras

- **WHEN** se abre la sección de géneros
- **THEN** cada entrada de un índice es un enlace con solo el nombre de la familia hacia `/explore?familia=<clave>`, sin número de
  álbumes ni carátula, y el índice se ve sin pulsar nada, también sin JavaScript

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
- **THEN** no aparece, y la séptima familia de sonido con álbumes (R&B, soul y funk) ocupa la sexta tarjeta grande

#### Scenario: Pocas familias

- **WHEN** solo cuatro familias de sonido y una escena tienen álbumes que mostrar
- **THEN** las cuatro se muestran en grande sin índice, y la escena va en su bloque, no entre las tarjetas

#### Scenario: Escena con detalle

- **WHEN** Latina es una de las cuatro escenas con más artistas
- **THEN** muestra su nombre, tres artistas y sus géneros principales, y toda la tarjeta lleva a `/explore?familia=latin`

#### Scenario: Género secundario no encabeza la escena

- **WHEN** un artista con muchos discos tiene un género de la escena solo en tercer lugar, y otros tres la tienen en el primero
- **THEN** la escena nombra a esos otros tres

#### Scenario: Escena con un solo género

- **WHEN** todos los artistas de K-pop y Corea que cuentan tienen solo "k-pop" de esa escena
- **THEN** la escena muestra sus artistas y no la línea de géneros

#### Scenario: Sin escenas que mostrar

- **WHEN** ninguna escena llega a 5 artistas
- **THEN** la sección no muestra el bloque Por escena ni su título

#### Scenario: Destacados no disponibles

- **WHEN** falla la lectura de los artistas y géneros de las escenas
- **THEN** cada escena se muestra solo con su nombre y sigue llevando a su listado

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
