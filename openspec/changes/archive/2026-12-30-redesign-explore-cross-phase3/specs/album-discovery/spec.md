## MODIFIED Requirements

### Requirement: Vista de familia de géneros

El listado de una familia (`/{locale}/explore?familia=<clave>`) SHALL mostrar, en este orden, la **cabecera de la familia** sin rótulo
de tipo de corte encima, una fila de **géneros de la familia**, un selector de **otras familias** plegado y los filtros de tipo y orden
sobre la rejilla. La fila de géneros SHALL ofrecer hasta 12 chips con los géneros de estilo más grandes de la familia (por número de
álbumes con ese género efectivo), cada uno enlazado a la página del género (`/{locale}/genre/<slug>`), con el nombre en el idioma activo
y sin mostrar ninguna cifra. Si la familia tiene más géneros con música que los de la fila, un enlace SHALL decir cuántos géneros son y llevar a
`/{locale}/genres?familia=<clave>` (capacidad `genre-index`). El selector de otras familias SHALL ser un desplegable cerrado por defecto que lista las familias que
muestra la portada (con álbumes y, si son escenas, con el mínimo de artistas) y marca la actual, agrupadas bajo «Por sonido»,
«Por escena» y «Otras formas», sin títulos de grupos vacíos. Una escena abierta por su dirección que no
llega al mínimo SHALL mostrar su listado y SHALL NOT sumarse al selector. Ningún listado de década, familia, género, novedades o próximos SHALL mostrar un rótulo de tipo de corte sobre
su título.

La **cabecera de la familia** SHALL mostrar su nombre, el título del listado y hasta tres fotos de sus artistas, cada una con el nombre del artista enlazado a su página. La primera foto SHALL ser la que la
representa en el cruce, si es un sonido; las demás SHALL seguir el orden de los artistas de cada familia («Exploración por década, género y familia») y cumplir las mismas condiciones de foto, con su autor y
licencia en un desplegable. Una familia de sonido SHALL enlazar además a la página completa del género que le da nombre; una escena u otra forma SHALL NOT hacerlo. Sin fotos utilizables, la cabecera SHALL
mostrarse solo con texto, sin huecos. SHALL NOT mostrar cifras de álbumes ni de artistas. La primera fila de discos SHALL NOT quedar más abajo que en la vista de década. El listado de familia y década conserva la cabecera de la década.

#### Scenario: Cabecera de un sonido

- **WHEN** una persona elige Rock en el cruce y abre su listado completo
- **THEN** la cabecera dice Rock, muestra primero al mismo artista del cruce y enlaza a la página completa de rock

#### Scenario: Cabecera de una escena

- **WHEN** abre `/es/explore?familia=latin`
- **THEN** ve hasta tres artistas de la escena con su nombre, sin enlace a una página de género

#### Scenario: Familia sin fotos

- **WHEN** ninguna foto de la familia se puede mostrar
- **THEN** la cabecera muestra el nombre y el título, sin huecos ni créditos

#### Scenario: Todos los géneros de la familia

- **WHEN** Rock tiene 75 géneros con música y la fila muestra 12
- **THEN** un enlace dice que son 75 y lleva a `/genres?familia=rock`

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
