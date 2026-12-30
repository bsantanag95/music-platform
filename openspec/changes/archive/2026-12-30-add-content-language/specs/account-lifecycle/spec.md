## ADDED Requirements

### Requirement: Idioma del contenido en la exportación

La exportación de datos SHALL incluir el idioma guardado de cada reseña y cada comentario propios, y en las reseñas, si lo detectó el sistema o lo eligió la
persona.

#### Scenario: Exportar una reseña con idioma elegido
- **WHEN** una persona que eligió «gallego» en una reseña exporta sus datos
- **THEN** la reseña aparece con idioma `gl` y la indicación de que lo eligió la persona
