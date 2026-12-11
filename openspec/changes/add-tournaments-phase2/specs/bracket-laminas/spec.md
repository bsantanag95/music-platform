## MODIFIED Requirements

### Requirement: Resolver por mis notas y no conozco a ninguno
El juego SHALL ofrecer "Resolver por mis notas" (para el cruce o la ronda) y "No conozco a ninguno" (para un cruce).
Ambos SHALL elegir al participante con mayor nota del dueño y, sin notas o con empate, a la mejor siembra. Esas
elecciones SHALL guardarse como automáticas y no contar como voto para el resultado de la comunidad; si el dueño después
elige a mano el mismo cruce, SHALL contar.

#### Scenario: Resolver la ronda por notas
- **WHEN** el dueño elige "Resolver por mis notas" en octavos y valoró a todos los participantes
- **THEN** cada cruce lo gana el de mayor nota y ninguna de esas elecciones cuenta como voto

#### Scenario: No conozco a ninguno
- **WHEN** el dueño elige "No conozco a ninguno" en un cruce sin notas propias
- **THEN** gana la mejor siembra del cruce y la elección no cuenta como voto

#### Scenario: Elegir a mano después
- **WHEN** el dueño resolvió un cruce por notas y luego toca a uno de los dos
- **THEN** la elección pasa a contar como voto

### Requirement: Página pública del cuadro y campeón
Un cuadro SHALL verse en la página pública de las Láminas del dueño según su audiencia, con las rondas como planilla
(ganadores resaltados, eliminados atenuados) y, si está completo, su campeón. Un cuadro incompleto SHALL mostrarse
hasta donde llegó. A quien no es su dueño, la página SHALL ofrecer "Arma la tuya" en el mismo torneo, y SHALL enlazar a
la página del torneo cuando existe.

#### Scenario: Cuadro completo y público
- **WHEN** alguien abre la página de un cuadro público completo
- **THEN** ve las rondas como planilla, el campeón destacado, "Arma la tuya" y "Ver el torneo"

#### Scenario: Cuadro privado
- **WHEN** un visitante abre un cuadro "Solo yo" de otra persona
- **THEN** no lo ve, igual que cualquier Lámina privada
