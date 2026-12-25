## ADDED Requirements

### Requirement: Los más coronados por género
La página completa de «Los más coronados» SHALL permitir filtrar el ranking de un tipo por familia de género. Un participante SHALL entrar en
una familia si una de sus 3 primeras etiquetas de estilo pertenece a ella, con el mismo umbral y el mismo orden que el ranking completo, y el
puesto SHALL calcularse dentro del género. Solo SHALL ofrecerse las familias con alguien en el ranking de ese tipo.

#### Scenario: Discos de metal
- **WHEN** alguien abre los más coronados de Discos y elige Metal
- **THEN** ve solo los discos con una etiqueta de metal entre sus 3 primeras, numerados desde 1

#### Scenario: Género sin nadie
- **WHEN** se pide un género en el que nadie de ese tipo pasa el umbral
- **THEN** la página muestra el estado vacío y permite volver a «Todos»
