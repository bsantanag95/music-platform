## RENAMED Requirements

- FROM: `### Requirement: Ligas en Jugar`
- TO: `### Requirement: Ligas en Torneos`

## MODIFIED Requirements

### Requirement: Alta de la liga
`/leagues/new` SHALL permitir, con sesión, elegir tipo, cadencia, plazas y los participantes de cada división con el buscador. Sin sesión
SHALL llevar a entrar.

#### Scenario: Crear desde Torneos
- **WHEN** alguien con sesión elige "Liga" en el menú Crear de Torneos
- **THEN** llega al alta y, al crearla, a la página de la liga

### Requirement: Ligas en Torneos
La portada de Torneos y la vista `/leagues` SHALL mostrar las ligas con temporada en curso y visibles, las de más votos en la última semana primero.

#### Scenario: Estante de ligas
- **WHEN** hay una liga en curso con votos
- **THEN** aparece en el estante "Ligas" de Torneos y en `/leagues`
