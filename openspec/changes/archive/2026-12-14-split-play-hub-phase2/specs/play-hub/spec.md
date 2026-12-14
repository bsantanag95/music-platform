## ADDED Requirements

### Requirement: Mis juegos desde Torneos

Con sesión, la portada de Torneos y sus vistas SHALL enlazar a Mis juegos junto a "Crear". Sin sesión MUST NOT mostrarlo. El menú "Crear" de
Torneos conserva sus cuatro opciones.

#### Scenario: Con sesión
- **WHEN** alguien con sesión abre `/es/leagues`
- **THEN** ve el enlace a `/es/me/games`

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/tournaments`
- **THEN** no ve ese enlace
