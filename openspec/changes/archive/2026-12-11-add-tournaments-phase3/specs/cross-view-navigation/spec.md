## ADDED Requirements

### Requirement: Enlace Jugar en la barra general

La barra general del header SHALL incluir "Jugar" (`/play`) entre Listas y Comunidad, marcado como actual en esa página.

#### Scenario: En la página Jugar
- **WHEN** se está en `/es/play`
- **THEN** el enlace "Jugar" tiene `aria-current="page"`
