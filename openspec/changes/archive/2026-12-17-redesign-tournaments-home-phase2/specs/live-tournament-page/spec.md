## MODIFIED Requirements

### Requirement: En vivo en Torneos
La portada de Torneos SHALL destacar un torneo en vivo visible que ya empezó y no terminó: el que termina antes. La vista `/live` SHALL usar la lista
de torneos con los que se votan ahora, y MUST permitir ver los que están por empezar y los terminados con el filtro de estado.

#### Scenario: Destacado
- **WHEN** hay un torneo en vivo en curso
- **THEN** aparece arriba en la portada de Torneos con su ronda, los cruces abiertos y cuándo cierra

#### Scenario: Por empezar
- **WHEN** el único torneo en vivo empieza mañana
- **THEN** no se destaca en la portada, y `/live` enlaza a los próximos, donde aparece con su fecha de inicio

#### Scenario: Terminado
- **WHEN** un torneo en vivo terminó
- **THEN** aparece en `/live?state=finished` con su campeón
