## MODIFIED Requirements

### Requirement: Título del torneo
El título del torneo SHALL ser el del cuadro original mientras sea público y visible; si no, SHALL mostrarse un título
generado por tipo y tamaño ("Torneo de 16 discos"), que en uno de músicos SHALL nombrar el instrumento ("Torneo de 16
guitarristas"). Esa descripción SHALL verse también junto a un título propio. El torneo no SHALL tener un texto propio que moderar: un título
ocultado por moderación deja de mostrarse junto con su cuadro.

#### Scenario: Cuadro original privado
- **WHEN** la creadora vuelve privado su cuadro y otra persona tiene uno público en el torneo
- **THEN** la página muestra "Torneo de 16 discos" en lugar del título de la creadora

#### Scenario: Título propio en un torneo de músicos
- **WHEN** alguien abre un torneo público de 16 guitarristas titulado "Los mejores de los 70"
- **THEN** lee ese título y "Torneo de 16 guitarristas"
