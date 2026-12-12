## RENAMED Requirements

- FROM: `### Requirement: En vivo en Jugar`
- TO: `### Requirement: En vivo en Torneos`

## MODIFIED Requirements

### Requirement: En vivo en Torneos
La portada de Torneos SHALL destacar un torneo en vivo visible que ya empezó y no terminó: el que termina antes. La vista `/live` SHALL listar los
visibles: primero los que se votan ahora, después los que están por empezar y al final los terminados, los más recientes primero.

#### Scenario: Destacado
- **WHEN** hay un torneo en vivo en curso
- **THEN** aparece arriba en la portada de Torneos con su ronda, los cruces abiertos y cuándo cierra

#### Scenario: Por empezar
- **WHEN** el único torneo en vivo empieza mañana
- **THEN** no se destaca en la portada y aparece en `/live` con su fecha de inicio

#### Scenario: Terminado
- **WHEN** un torneo en vivo terminó
- **THEN** aparece en `/live` después de los que están por empezar
