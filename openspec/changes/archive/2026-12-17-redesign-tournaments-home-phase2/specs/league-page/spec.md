## MODIFIED Requirements

### Requirement: Ligas en Torneos
La portada de Torneos y la vista `/leagues` SHALL mostrar en la lista de torneos las ligas visibles con temporada en curso, con el cierre de su
jornada. Una liga cuya última temporada terminó MUST poder encontrarse con el filtro de estado.

#### Scenario: Estante de ligas
- **WHEN** hay una liga en curso con votos
- **THEN** aparece en la lista de la portada de Torneos y en `/leagues`

#### Scenario: Liga terminada
- **WHEN** la última temporada de una liga terminó y no hay otra en curso
- **THEN** aparece en `/leagues?state=finished` con quien ganó la Primera
