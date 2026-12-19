# league-page Specification

## Purpose
Página de la liga, alta, estante de ligas en Torneos e imagen de la tabla. Origen: add-tournaments-phase5, ADR 0085.
## Requirements
### Requirement: Página de la liga
`/leagues/<id>` SHALL mostrar el título, la temporada, la tabla de cada división con sus zonas, la jornada en curso con sus duelos (enlace
a cada uno para votar) y el calendario con los resultados de las jornadas cerradas.

#### Scenario: Jornada en curso
- **WHEN** se abre la página de una liga con la jornada 2 abierta
- **THEN** se ven las tablas y los duelos de la jornada 2 con su cierre

### Requirement: Alta de la liga
`/leagues/new` SHALL permitir, con sesión, elegir tipo, los participantes de cada división con el buscador, cadencia, divisiones y plazas. La vista previa SHALL mostrar la
tabla de cada división, cuántas jornadas tendrá la temporada y, con más de una división, qué puestos suben y bajan. Si las plazas no caben en la división más chica, el estado
SHALL decir cuántos participantes faltan y en cuál. Quitar una división que tiene participantes SHALL pedir confirmación. Sin sesión SHALL llevar a entrar.

#### Scenario: Crear desde Torneos
- **WHEN** alguien con sesión elige "Liga" en el menú Crear de Torneos
- **THEN** llega al alta y, al crearla, a la página de la liga

#### Scenario: Dos divisiones
- **WHEN** hay dos divisiones de 4 y una plaza
- **THEN** la vista marca «baja» en el último de Primera y «sube» en el primero de Segunda

#### Scenario: Plazas que no caben
- **WHEN** hay dos divisiones de 4 y alguien elige 2 plazas
- **THEN** el estado dice que falta 1 participante en Primera

### Requirement: Imagen de la tabla
La liga SHALL compartirse como imagen solo con texto: la tabla de la primera división en Historia, Publicación y Enlace.

#### Scenario: Compartir la liga
- **WHEN** se comparte una liga
- **THEN** la imagen muestra la tabla de Primera con puntos, sin caras

### Requirement: Ligas en Torneos
La portada de Torneos y la vista `/leagues` SHALL mostrar en la lista de torneos las ligas visibles con temporada en curso, con el cierre de su
jornada. Una liga cuya última temporada terminó MUST poder encontrarse con el filtro de estado.

#### Scenario: Estante de ligas
- **WHEN** hay una liga en curso con votos
- **THEN** aparece en la lista de la portada de Torneos y en `/leagues`

#### Scenario: Liga terminada
- **WHEN** la última temporada de una liga terminó y no hay otra en curso
- **THEN** aparece en `/leagues?state=finished` con quien ganó la Primera

