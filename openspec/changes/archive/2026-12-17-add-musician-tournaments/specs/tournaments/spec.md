## MODIFIED Requirements

### Requirement: Torneo como conjunto fijo de participantes
Cada cuadro SHALL pertenecer a un torneo: el conjunto de sus participantes (tipo, tamaño, entidades del
catálogo y, si es de músicos, instrumento) y la
siembra del cuadro que lo originó. Crear un cuadro desde cero SHALL crear su torneo. Los participantes y el instrumento de un torneo SHALL
ser fijos, y un cuadro armado sobre él SHALL tener su mismo instrumento. Los cuadros existentes antes de este cambio SHALL quedar cada uno en un torneo propio con sus participantes y
su siembra.

#### Scenario: Cuadro nuevo
- **WHEN** alguien arma un cuadro de 16 discos desde una discografía
- **THEN** se crea un torneo con esos 16 discos y su siembra, y el cuadro pertenece a él

#### Scenario: Cuadro de la fase 1
- **WHEN** se aplica la migración sobre una base con cuadros de la fase 1
- **THEN** cada cuadro queda en un torneo propio con sus participantes y su siembra

#### Scenario: Arma la tuya en un torneo de músicos
- **WHEN** alguien toca "Arma la tuya" en un torneo de bateristas
- **THEN** su cuadro es de bateristas, con los mismos participantes

### Requirement: Cuadro de la comunidad
El torneo SHALL tener un cuadro de la comunidad con la siembra del cuadro original, resuelto ronda por ronda. Cada cruce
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
