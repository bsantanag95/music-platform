## MODIFIED Requirements

### Requirement: Formato del torneo
El torneo SHALL guardar el formato del cuadro que lo creó (eliminación directa, grupos más eliminación, «El que gana sigue» o «Canción por canción»). "Arma la tuya" SHALL crear el
cuadro con ese formato y, en «El que gana sigue», con el mismo orden de entrada.

#### Scenario: Arma la tuya en un torneo de grupos
- **WHEN** alguien toca "Arma la tuya" en un torneo de grupos de 16
- **THEN** su cuadro es de grupos de 16, con los mismos grupos

#### Scenario: Arma la tuya en El que gana sigue
- **WHEN** alguien toca "Arma la tuya" en un torneo «El que gana sigue» de 13 participantes
- **THEN** su partida es de ese formato, con los mismos 13 en el mismo orden

#### Scenario: Arma la tuya en Canción por canción
- **WHEN** alguien toca "Arma la tuya" en un torneo «Canción por canción» de 12 cruces
- **THEN** su partida enfrenta los mismos dos discos con los mismos 12 cruces

### Requirement: Cuadro de la comunidad
Un torneo de eliminación directa o de grupos SHALL tener un cuadro de la comunidad con la siembra del cuadro original, resuelto ronda por ronda. Cada cruce
SHALL ganarlo, en este orden: quien tiene más votos directos contra el otro en ese torneo; si no hay votos directos o hay
empate, quien tiene mayor fuerza en un modelo de comparación por pares (Bradley-Terry) ajustado con todas las preferencias
del torneo; si ninguno de los dos tiene preferencias, quien tiene mayor nota media de la casa; y si persiste el empate, la
mejor siembra. En un torneo de músicos la nota media MUST NOT usarse: decide la siembra. Cada cruce SHALL indicar cuántos votos directos lo respaldan y con qué criterio se resolvió. El cuadro de la
comunidad SHALL mostrarse solo desde 3 jugadas; antes, SHALL decirse cuántas faltan.

#### Scenario: Votos directos
- **WHEN** en un torneo 5 elecciones dieron a A sobre B y 2 a B sobre A, y A y B se cruzan en el cuadro de la comunidad
- **THEN** gana A y el cruce dice "7 votos"

#### Scenario: Sin votos directos
- **WHEN** A y B se cruzan en semifinales de la comunidad y ninguna jugada los enfrentó
- **THEN** gana el de mayor fuerza según todas las preferencias del torneo y el cruce lo indica como estimado

#### Scenario: Pocas jugadas
- **WHEN** un torneo tiene 2 jugadas
- **THEN** su página dice que falta 1 jugada para ver el cuadro de la comunidad

#### Scenario: Torneo de músicos sin votos en un cruce
- **WHEN** en un torneo de guitarristas nadie resolvió a mano un cruce y uno de los dos tiene mejor nota media como artista
- **THEN** pasa el de mejor siembra

#### Scenario: Torneo sin cuadro
- **WHEN** un torneo «El que gana sigue» tiene 10 jugadas
- **THEN** su página muestra con quién termina la gente y no un cuadro de la comunidad

#### Scenario: Canción por canción sin cuadro
- **WHEN** un torneo «Canción por canción» tiene 10 jugadas
- **THEN** su página muestra el marcador de los dos discos y no un cuadro de la comunidad
