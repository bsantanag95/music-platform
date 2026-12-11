## ADDED Requirements

### Requirement: Formato del torneo
El torneo SHALL guardar el formato del cuadro que lo creó (eliminación directa o grupos más eliminación). "Arma la tuya" SHALL crear el
cuadro con ese formato.

#### Scenario: Arma la tuya en un torneo de grupos
- **WHEN** alguien toca "Arma la tuya" en un torneo de grupos de 16
- **THEN** su cuadro es de grupos de 16, con los mismos grupos

### Requirement: Fase de grupos de la comunidad
En un torneo de grupos, cada duelo de grupo elegido a mano SHALL contar como preferencia por pares, como un cruce. El cuadro de la
comunidad SHALL resolver cada duelo de grupo con el mismo criterio que un cruce, armar las tablas con el desempate del formato y jugar la
eliminación con sus clasificados.

#### Scenario: Tabla de la comunidad
- **WHEN** un torneo de grupos tiene 3 jugadas
- **THEN** la comunidad tiene una tabla por grupo y su eliminación sale de los dos primeros de cada una
