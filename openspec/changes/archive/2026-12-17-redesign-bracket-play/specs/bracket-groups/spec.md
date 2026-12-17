## MODIFIED Requirements

### Requirement: Grupos desde la siembra
Los grupos SHALL armarse desde la siembra por bombos de G participantes (G = cantidad de grupos), en serpentina: cada grupo SHALL tener
un participante de cada bombo y las dos primeras siembras SHALL NOT compartir grupo. Antes de jugar, el dueño SHALL poder intercambiar a dos participantes
desde las tablas de los grupos, que SHALL rearmarse al instante. Con elecciones hechas, cambiar la siembra SHALL exigir volver a empezar.

#### Scenario: Ocho participantes
- **WHEN** se arma un cuadro de grupos de 8
- **THEN** el grupo A tiene las siembras 1, 4, 5 y 8, y el grupo B las 2, 3, 6 y 7

#### Scenario: Intercambiar entre grupos
- **WHEN** el dueño, sin haber jugado, intercambia a uno del grupo A con uno del grupo B y guarda
- **THEN** cada uno queda en el grupo del otro

### Requirement: Jugar la fase de grupos
Cada grupo SHALL jugar sus 6 duelos de todos contra todos en la misma pantalla de juego que la eliminación, grupo por grupo, con una elección por
duelo, "Resolver por mis notas" y "No conozco a ninguno". La pantalla SHALL decir qué grupo se juega y cuántos duelos van. Al decidirse todos los grupos
SHALL mostrar quiénes pasan a la eliminación. La tabla SHALL ordenar por victorias; entre dos empatados SHALL decidir su duelo y entre tres o más,
las victorias entre ellos y después la siembra. Pasan los dos primeros.

#### Scenario: De un grupo al siguiente
- **WHEN** se elige el sexto duelo del grupo A
- **THEN** el juego sigue con el primer duelo del grupo B

#### Scenario: Fin de los grupos
- **WHEN** se elige el último duelo de un cuadro de grupos de 8
- **THEN** se ven los 4 que pasan y un botón para jugar las semifinales

#### Scenario: Empate a dos
- **WHEN** dos participantes de un grupo terminan con dos victorias
- **THEN** queda primero el que ganó el duelo entre ellos

#### Scenario: Empate circular
- **WHEN** tres participantes terminan con una victoria cada uno y se ganaron en círculo
- **THEN** quedan ordenados por su siembra

### Requirement: Ver los grupos
La página del cuadro, la de su dueño y la vista del cuadro dentro del juego SHALL mostrar la tabla de cada grupo (victorias y quién pasa) antes de las
rondas de la eliminación. Dentro del juego, los duelos de cada grupo SHALL poder resolverse desde ahí, uno a uno o el grupo en curso por notas.
La Lámina del cuadro SHALL mostrar la eliminación con el antetítulo del formato.

#### Scenario: Tabla del grupo
- **WHEN** se abre la página pública de un cuadro de grupos
- **THEN** cada grupo muestra a sus cuatro participantes con sus victorias y marca a los dos que pasan

#### Scenario: Recién creado
- **WHEN** el dueño abre un cuadro de grupos sin jugar
- **THEN** ve los grupos con cero victorias, la eliminación por definir y «Empezar torneo»
