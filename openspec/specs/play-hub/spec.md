# play-hub Specification

## Purpose
Página Jugar (`/play`): reúne torneos, enfrentamientos, tier lists y Tops de la comunidad, con accesos para crear los propios.
## Requirements
### Requirement: Página Jugar

El sistema SHALL ofrecer una página pública `/<locale>/play` que reúna lo que se puede jugar: torneos con página, ordenados por
jugadas y luego por los más recientes; enfrentamientos directos, primero los más votados de los últimos 7 días y después los
más votados de siempre; y tier lists y Tops públicos recientes. Cada estante MUST mostrar como máximo 12 elementos, MUST
omitirse si está vacío y MUST respetar la visibilidad de cada objeto (cuadros, tier lists y Tops solo públicos, visibles para
moderación, de perfiles públicos y cuentas activas, sin bloqueo con quien mira).

#### Scenario: Estantes con contenido
- **WHEN** hay un torneo con página, un duelo con votos y una tier list pública
- **THEN** la página muestra los estantes Torneos, Enfrentamientos y Tier lists y Tops, cada elemento enlazado a su página

#### Scenario: Torneo sin cuadros públicos
- **WHEN** un torneo no tiene ningún cuadro público visible
- **THEN** no aparece en el estante de torneos

#### Scenario: Duelos de la semana primero
- **WHEN** un duelo tiene votos de los últimos 7 días y otro solo votos antiguos, más numerosos
- **THEN** el duelo con votos recientes aparece antes

#### Scenario: Nada para jugar
- **WHEN** no hay torneos con página, duelos ni Láminas públicas
- **THEN** la página muestra un estado vacío con los accesos para crear

### Requirement: Accesos de creación en Jugar

La página Jugar SHALL ofrecer accesos para armar un cuadro, armar una tier list o un Top y enfrentar dos. Armar MUST llevar a
`/me/cards` con sesión y a entrar sin ella. Enfrentar dos MUST llevar a la búsqueda con la indicación de usar «Enfrentar con…»
en un artista, un disco o una canción: un duelo siempre parte de uno de sus lados.

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión toca "Arma un cuadro"
- **THEN** va a la página de entrada

