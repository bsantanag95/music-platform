# home-play Specification

## Purpose
Presencia de Torneos en Inicio: el duelo destacado para quien no tiene sesión y «Para jugar» (duelos sin votar y cuadros de quienes sigue) para quien la tiene.
## Requirements
### Requirement: Duelo destacado en Inicio sin sesión

Inicio sin sesión SHALL mostrar un duelo destacado, votable con un toque, debajo del hero: el más votado de los últimos 7 días o,
si no hay, el más votado de siempre. Sin cuenta, tocar un lado MUST guardar la intención de voto y llevar a entrar o registrarse
(T5): el voto se emite al volver con sesión, nunca antes. Sin duelos, la sección MUST omitirse. La sección MUST enlazar a Torneos.

#### Scenario: Votar sin cuenta desde Inicio
- **WHEN** alguien sin sesión toca un lado del duelo destacado
- **THEN** ve la invitación a entrar o registrarse con la intención de votar ese lado, y no se registra ningún voto

#### Scenario: Sin duelos
- **WHEN** no existe ningún duelo
- **THEN** Inicio sin sesión no muestra la sección

### Requirement: Para jugar en Inicio con sesión

Inicio con sesión SHALL mostrar "Para jugar" con hasta 3 duelos populares que quien mira todavía no votó y hasta 4 cuadros
públicos recientes de cuentas que sigue, excluyendo los de torneos en los que ya tiene un cuadro. Si las dos listas están vacías,
la sección MUST omitirse.

#### Scenario: Duelo ya votado
- **WHEN** quien mira ya votó el duelo más popular
- **THEN** ese duelo no aparece en "Para jugar"

#### Scenario: Torneo ya jugado
- **WHEN** una cuenta seguida publicó un cuadro de un torneo en el que quien mira ya tiene el suyo
- **THEN** ese cuadro no aparece

