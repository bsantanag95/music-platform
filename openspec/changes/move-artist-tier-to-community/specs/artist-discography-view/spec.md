## MODIFIED Requirements

### Requirement: Vistas grilla y tabla

Cada sección SHALL poder verse como grilla de carátulas o como tabla. La vista por defecto SHALL ser grilla en
Principal y tabla en las demás secciones. Un selector de vista SHALL permitir cambiarla entre las dos, y la elección
SHALL recordarse por sección en el navegador del visitante; si el almacenamiento del navegador no está disponible,
SHALL usarse la vista por defecto sin error. Un valor recordado que no sea una vista conocida (incluido «tier», que fue
una vista) SHALL tratarse como si no hubiera elección.

#### Scenario: Vistas por defecto

- **WHEN** una persona abre por primera vez un artista y pasa de Principal a En vivo
- **THEN** Principal se muestra en grilla y En vivo en tabla

#### Scenario: Elección recordada

- **WHEN** una persona cambia Principal a tabla y vuelve a la página otro día
- **THEN** Principal se muestra en tabla

#### Scenario: Tier recordado

- **WHEN** el navegador tiene guardado «tier» para Principal y la persona abre un artista
- **THEN** Principal se muestra en grilla, con sus discos, sin error

#### Scenario: Valor recordado desconocido

- **WHEN** el navegador tiene guardado para Principal un valor que no es grilla ni tabla
- **THEN** Principal se muestra en grilla, sin error
