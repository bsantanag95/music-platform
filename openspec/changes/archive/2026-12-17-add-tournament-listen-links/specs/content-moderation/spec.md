## ADDED Requirements

### Requirement: Reportar un enlace de escucha
Una cuenta con sesión SHALL poder reportar el enlace del creador desde el menú «Escuchar», con un motivo, y MUST NOT tener más de un reporte abierto sobre el
mismo enlace. Las búsquedas automáticas MUST NOT poder reportarse. Si el creador cambia el enlace, el reporte SHALL seguir apuntando al que se reportó.

#### Scenario: Reportar
- **WHEN** una cuenta reporta el enlace de un participante
- **THEN** queda un reporte pendiente y el enlace sigue visible hasta que se revise

#### Scenario: Sin sesión
- **WHEN** se reporta sin sesión
- **THEN** la API responde `401` y no crea el reporte

#### Scenario: Cambiado después del reporte
- **WHEN** el creador cambia el enlace antes de la revisión
- **THEN** moderación ve el contenido reportado y que ya no está en uso

### Requirement: Retirar un enlace de escucha
Quien modera SHALL ver en la cola el enlace reportado con su dirección, el participante y el torneo, y SHALL poder retirarlo y restaurarlo, con registro de la
acción. Retirado, el participante SHALL ofrecer solo las búsquedas, su creador SHALL ver que moderación lo retiró, y ese mismo contenido MUST NOT poder ponerse
otra vez para ese participante en ese torneo. Otro contenido SHALL poder ponerse.

#### Scenario: Retirar
- **WHEN** moderación retira un enlace
- **THEN** deja de verse en todos los cruces y quedan las búsquedas

#### Scenario: Volver a poner lo retirado
- **WHEN** el creador pega el mismo video, aunque sea con otra forma de dirección
- **THEN** se rechaza con el motivo

#### Scenario: Restaurar
- **WHEN** moderación restaura el enlace y el creador no puso otro
- **THEN** vuelve a verse en el menú

#### Scenario: Restaurar con otro puesto
- **WHEN** moderación restaura un enlace y el creador ya había puesto otro
- **THEN** sigue en uso el nuevo, y el restaurado se puede volver a poner
