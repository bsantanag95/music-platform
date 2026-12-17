## ADDED Requirements

### Requirement: Descartar un duelo
Con sesión, «No conozco a ninguno» SHALL guardar que esa cuenta descartó el duelo, una sola vez aunque se repita. Un duelo descartado MUST NOT
volver a ofrecerse para votar en la tanda de Torneos ni en «Para jugar», y SHALL seguir en los listados y en su página. Votarlo SHALL borrar
el descarte. El descarte MUST ser privado, MUST NOT contar como voto y MUST borrarse con la cuenta. Sin sesión MUST NOT guardarse nada. Un
duelo de liga o en vivo MUST NOT poder descartarse.

#### Scenario: Descartar con sesión
- **WHEN** una persona con sesión toca «No conozco a ninguno» y vuelve a abrir Torneos
- **THEN** ese duelo no está en la tanda y sigue en `/duels`

#### Scenario: Votar después
- **WHEN** vota en su página un duelo que había descartado
- **THEN** el voto se registra y el descarte se borra

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión pide descartar un duelo
- **THEN** la respuesta es 401 y no se guarda nada
