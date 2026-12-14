## MODIFIED Requirements

### Requirement: Entradas a la discografía
La pestaña Discografías de Progreso SHALL listar hasta 12 artistas con 3 discos valorados o más, de mayor a menor cantidad. La página del artista SHALL enlazar a la discografía propia a
quien tiene 3 discos valorados de ese artista.

#### Scenario: Con artistas suficientes
- **WHEN** una persona con 4 discos valorados de un artista abre `/me/progress`
- **THEN** ve ese artista y llega a su página

#### Scenario: Sin artistas suficientes
- **WHEN** una persona no tiene 3 discos valorados de ningún artista
- **THEN** Progreso no muestra ese bloque
