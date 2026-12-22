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

### Requirement: Torneo oficial destacado en Para jugar

«Para jugar» de Inicio con sesión SHALL abrir con el **torneo oficial destacado**: el torneo oficial publicado más recientemente, dentro de los
30 días siguientes a su publicación, en el que quien mira todavía no tiene cuadro. Su tarjeta MUST llevar la insignia «Oficial», el título, el
tamaño y una acción «Jugar» que lleve a la página del torneo. Un torneo oficial retirado o no publicado MUST NOT aparecer. La sección MUST
mostrarse aunque el torneo oficial sea lo único que hay; sin torneo oficial por jugar y sin nada más, MUST omitirse.

#### Scenario: Oficial recién publicado
- **WHEN** se publicó un torneo oficial hace 3 días y quien mira no lo ha jugado
- **THEN** «Para jugar» abre con su tarjeta «Oficial» y la acción «Jugar»

#### Scenario: Oficial ya jugado
- **WHEN** quien mira ya tiene su cuadro de ese torneo oficial y existe otro oficial publicado hace 10 días que no ha jugado
- **THEN** se destaca el otro

#### Scenario: Oficial vencido
- **WHEN** el único torneo oficial se publicó hace 45 días
- **THEN** no se destaca en Inicio, pero sigue en la lista de Torneos

#### Scenario: Oficial retirado
- **WHEN** el admin retira el torneo oficial destacado
- **THEN** deja de aparecer en «Para jugar» de inmediato

