## ADDED Requirements

### Requirement: Torneo oficial en la zona destacada

La zona destacada de la portada de Torneos SHALL dar prioridad a un torneo oficial publicado hace menos de 30 días sobre el cuadro destacado
habitual; el torneo en vivo en curso conserva la prioridad sobre ambos. Con sesión, el oficial MUST ser uno en el que quien mira todavía no
tiene cuadro; sin sesión, el publicado más recientemente. El torneo destacado MUST NOT repetirse en la lista de abajo cuando no hay filtros.

#### Scenario: Oficial por jugar
- **WHEN** hay un torneo oficial publicado hace 5 días y un cuadro muy jugado de la semana, y no hay torneo en vivo abierto
- **THEN** la zona destacada muestra el torneo oficial

#### Scenario: Torneo en vivo en curso
- **WHEN** hay un torneo en vivo abierto y un torneo oficial reciente
- **THEN** la zona destacada muestra el torneo en vivo y el oficial queda en la lista

#### Scenario: Sin oficial reciente
- **WHEN** el último torneo oficial se publicó hace 40 días
- **THEN** la zona destacada muestra el cuadro habitual
