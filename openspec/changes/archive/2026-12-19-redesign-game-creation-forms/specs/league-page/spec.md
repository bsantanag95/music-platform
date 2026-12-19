## MODIFIED Requirements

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
