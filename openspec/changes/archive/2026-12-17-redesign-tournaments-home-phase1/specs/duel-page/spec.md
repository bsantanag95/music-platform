## ADDED Requirements

### Requirement: Crédito de las fotos del duelo
Donde un duelo muestre la foto de un artista (su página, Torneos e Inicio) SHALL verse el autor y la licencia de cada foto junto al duelo, con
enlace al archivo y a la licencia cuando se conozcan, sin tener que votar ni abrir nada. Un lado sin foto, un disco o una canción MUST NOT generar crédito.

#### Scenario: Dos artistas con foto
- **WHEN** se abre un duelo entre dos artistas con foto de Commons
- **THEN** se ven el autor y la licencia de las dos

#### Scenario: Duelo de discos
- **WHEN** el duelo es entre dos discos
- **THEN** no aparece la línea de créditos
