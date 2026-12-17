## ADDED Requirements

### Requirement: "Dónde verlo" en la portada de un video

En la página de un video de concierto, el bloque "Dónde verlo" SHALL mostrarse en la portada, debajo de la ficha y antes
del bloque de comunidad, con el mismo ancho que la ficha. En móvil SHALL seguir a la ficha en el mismo orden. El tipo de
obra de la identidad SHALL decir "Video en vivo" en vez de "En vivo".

#### Scenario: Escritorio

- **WHEN** una persona abre un video de concierto en escritorio
- **THEN** ve la identidad con "Video en vivo", la ficha y debajo "Dónde verlo", y la comunidad después

#### Scenario: Móvil

- **WHEN** una persona abre un video de concierto en móvil
- **THEN** las zonas se apilan como siempre y "Dónde verlo" queda entre la ficha y la comunidad, sin desbordamiento
  horizontal
