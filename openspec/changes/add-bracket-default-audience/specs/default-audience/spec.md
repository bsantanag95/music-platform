## ADDED Requirements

### Requirement: El cuadro de un torneo que se juega
El cuadro que se crea al jugar un torneo existente («Arma la tuya» o guardar lo jugado sin cuenta) SHALL nacer con la audiencia
por defecto del usuario y, sin preferencia, con el default de las listas (`followers`). La preferencia SHALL resolverse en el
servidor. El cuadro con el que se crea un torneo NO SHALL consultarla: nace `private`. «Aplicar a lo existente» NO SHALL cambiar
la audiencia de los cuadros.

#### Scenario: Sin preferencia
- **WHEN** un usuario sin audiencia por defecto juega un torneo de otra persona
- **THEN** su cuadro nace `followers`

#### Scenario: Con preferencia
- **WHEN** un usuario con audiencia por defecto `public` guarda un torneo que jugó sin cuenta
- **THEN** su cuadro nace `public`

#### Scenario: Crear un torneo no la consulta
- **WHEN** un usuario con audiencia por defecto `public` crea un cuadro nuevo
- **THEN** el cuadro nace `private`

#### Scenario: Aplicar a lo existente no toca los cuadros
- **WHEN** un usuario aplica `private` a todo lo existente
- **THEN** sus cuadros conservan su audiencia
