## MODIFIED Requirements

### Requirement: Exploración por década y por género

La vista `/explore` SHALL ofrecer navegación por **década** (derivada de
`release_group.first_release_year`), por **familia** de géneros y por **género** (derivados de
los géneros efectivos de cada álbum, ver capability `genre-seeds`). La sección de géneros (ancla
`generos`) SHALL mostrar las familias con álbumes en el orden de la taxonomía, en dos niveles: las **seis
primeras familias de sonido** con álbumes como tarjetas grandes y **todas las demás** —el resto de las de
sonido, luego las escenas y, al final, las otras formas— en un **índice tipográfico**: una lista de enlaces de texto con el
nombre de cada familia, en columnas (dos en el teléfono, hasta cuatro en escritorio), sin carátulas, sin
desplegable y siempre visible. Una familia sin álbumes SHALL NOT aparecer en ningún nivel. Una **escena** SHALL aparecer
solo si al menos 5 artistas tienen un género suyo entre sus 3 primeros géneros de estilo; su listado SHALL poder abrirse por su
dirección aunque no aparezca. Cada tarjeta grande
SHALL ser visual: un mosaico de hasta cuatro carátulas de discos de estudio de la familia con el nombre de la
familia encima. Una familia de las seis sin carátulas disponibles SHALL mostrarse como tarjeta plana con su
nombre. Ni las tarjetas ni el índice SHALL mostrar número de álbumes ni barra de tamaño: el conteo dice qué se
ha explorado, no cuánto pesa la familia. Con seis o menos familias con álbumes, el índice SHALL omitirse. Cada
familia, en los dos niveles, SHALL enlazar a `/{locale}/explore?familia=<clave>`. Las décadas se describen en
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
- **THEN** la sección de géneros muestra en grande Rock, Metal, Punk y hardcore, Pop, Electrónica y Hip hop, en ese orden, y las
  otras 24 en el índice: las 9 de sonido restantes, luego las escenas y, al final, Religiosa y Palabra y escena

#### Scenario: Índice sin cifras

- **WHEN** se abre la sección de géneros
- **THEN** cada entrada del índice es un enlace con solo el nombre de la familia hacia `/explore?familia=<clave>`, sin número de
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

#### Scenario: Familia principal sin álbumes

- **WHEN** la familia Punk y hardcore no tiene álbumes
- **THEN** no aparece, y la séptima familia de sonido con álbumes (R&B, soul y funk) ocupa la sexta tarjeta grande

#### Scenario: Pocas familias

- **WHEN** solo cuatro familias tienen álbumes
- **THEN** las cuatro se muestran en grande y no hay índice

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

### Requirement: Vista de familia de géneros

El listado de una familia (`/{locale}/explore?familia=<clave>`) SHALL mostrar, en este orden, el título de la familia sin rótulo
de tipo de corte encima, una fila de **géneros de la familia**, un selector de **otras familias** plegado y los filtros de tipo y orden
sobre la rejilla. La fila de géneros SHALL ofrecer hasta 12 chips con los géneros de estilo más grandes de la familia (por número de
álbumes con ese género efectivo), cada uno enlazado a la página del género (`/{locale}/genre/<slug>`), con el nombre en el idioma activo
y sin mostrar ninguna cifra. El selector de otras familias SHALL ser un desplegable cerrado por defecto que lista las familias que
muestra la portada (con álbumes y, si son escenas, con el mínimo de artistas) y marca la actual. Una escena abierta por su dirección que no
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
- **THEN** el selector de otras familias está cerrado y el primer disco queda a la vista sin una fila de veinte chips antes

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
