## MODIFIED Requirements

### Requirement: Para jugar en Inicio con sesión

Inicio con sesión SHALL mostrar "Para jugar" con el torneo en vivo que se está votando y cierra antes, hasta 3 duelos populares que quien mira todavía
no votó y hasta 4 cuadros públicos recientes de cuentas que sigue, excluyendo los de torneos en los que ya tiene un cuadro. El torneo en vivo MUST
decir su ronda y cuándo cierra, y uno que todavía no empezó o ya terminó MUST NOT aparecer. Si no hay nada de los tres, la sección MUST omitirse.

#### Scenario: Duelo ya votado
- **WHEN** quien mira ya votó el duelo más popular
- **THEN** ese duelo no aparece en "Para jugar"

#### Scenario: Torneo ya jugado
- **WHEN** una cuenta seguida publicó un cuadro de un torneo en el que quien mira ya tiene el suyo
- **THEN** ese cuadro no aparece

#### Scenario: Torneo en vivo en curso
- **WHEN** un torneo en vivo está en semifinales y otro empieza mañana
- **THEN** aparece solo el primero, con su ronda y su cierre
