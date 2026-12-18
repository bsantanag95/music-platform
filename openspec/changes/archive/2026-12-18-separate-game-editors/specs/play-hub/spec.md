## MODIFIED Requirements

### Requirement: Crear desde Torneos

Torneos SHALL ofrecer en la portada y en sus vistas un único acceso "Crear" con cuatro opciones, cada una con una línea que la explica: cuadro, torneo
en vivo, liga y enfrentamiento. El menú MUST operarse con teclado y cerrarse con Escape. Cada opción MUST llevar a su propio editor: cuadro, a
`/brackets/new`; en vivo, a `/live/new`; liga, a `/leagues/new`; enfrentamiento, a `/duels/new`, que pide elegir el primer lado. Sin sesión,
las cuatro MUST llevar a entrar.

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión elige "Cuadro"
- **THEN** va a la página de entrada

#### Scenario: Formulario elegido
- **WHEN** alguien con sesión elige "Cuadro"
- **THEN** llega a `/brackets/new` con solo el formulario del cuadro

#### Scenario: Enfrentamiento
- **WHEN** alguien con sesión elige "Enfrentamiento"
- **THEN** llega a `/duels/new`, no a la búsqueda
