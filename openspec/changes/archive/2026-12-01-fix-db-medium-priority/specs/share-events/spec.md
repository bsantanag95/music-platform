## ADDED Requirements

### Requirement: Retención de 12 meses

Los registros de compartir SHALL conservarse 12 meses. Registrar un uso de la hoja SHALL, después de responder, borrar los
registros de más de 12 meses, sin hacer esperar a quien comparte y sin que un fallo de ese borrado afecte al registro. El
job de mantenimiento (`database-operations`) SHALL aplicar la misma retención aunque nadie comparta.

#### Scenario: Registro con eventos antiguos

- **WHEN** alguien comparte y hay registros de compartir de hace 13 meses
- **THEN** su registro se guarda y los de hace 13 meses se borran tras la respuesta

#### Scenario: El borrado falla

- **WHEN** borrar los registros antiguos falla
- **THEN** el registro nuevo ya quedó guardado y la petición respondió con éxito
