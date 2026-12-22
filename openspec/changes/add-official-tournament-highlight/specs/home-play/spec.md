## ADDED Requirements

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
