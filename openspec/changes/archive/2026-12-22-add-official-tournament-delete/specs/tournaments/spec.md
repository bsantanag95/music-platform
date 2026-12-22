## ADDED Requirements

### Requirement: Borrado de torneos oficiales

Una persona con `editorial.publish` SHALL poder borrar un torneo oficial **no publicado** (borrador o retirado) en el que **nadie más tenga
cuadro**, sea público o privado. Un torneo oficial publicado MUST retirarse antes de poder borrarse. Si existe el cuadro de cualquier otra
cuenta, el borrado MUST rechazarse con el código `OFFICIAL_TOURNAMENT_PLAYED` y el torneo MUST quedar como estaba. El borrado SHALL eliminar el
cuadro oficial, sus participantes y elecciones, y el torneo con sus entradas, y MUST NOT tocar ningún cuadro de otra cuenta. Sin el permiso,
MUST responder `ROLE_REQUIRED`. Cada borrado MUST dejar un registro con quién lo hizo, cuándo y el título del torneo, que sobrevive al borrado. Un torneo
publicado MUST rechazarse con `OFFICIAL_TOURNAMENT_PUBLISHED`.

#### Scenario: Borrar un borrador
- **WHEN** un admin borra un torneo oficial que nunca se publicó y nadie jugó
- **THEN** el torneo deja de existir y queda un registro con su título y quién lo borró

#### Scenario: Retirado y sin jugadas
- **WHEN** un admin borra un torneo oficial retirado en el que nadie tiene cuadro
- **THEN** se borra

#### Scenario: Publicado
- **WHEN** un admin intenta borrar un torneo oficial publicado
- **THEN** se rechaza con `OFFICIAL_TOURNAMENT_PUBLISHED` y debe retirarlo primero

#### Scenario: Ya lo jugó alguien
- **WHEN** una cuenta tiene su cuadro de ese torneo, aunque sea privado
- **THEN** el borrado se rechaza con `OFFICIAL_TOURNAMENT_PLAYED`, el torneo sigue retirado y el cuadro de esa cuenta no cambia

#### Scenario: Sin permiso
- **WHEN** una cuenta sin `editorial.publish` intenta borrarlo
- **THEN** se rechaza con `ROLE_REQUIRED`
