## MODIFIED Requirements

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
