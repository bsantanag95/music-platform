## RENAMED Requirements

- FROM: `### Requirement: Enlace Jugar en la barra general`
- TO: `### Requirement: Enlace Torneos en la barra general`

## MODIFIED Requirements

### Requirement: Enlace Torneos en la barra general

La barra general del header SHALL incluir "Torneos" (`/tournaments`) entre Listas y Comunidad. MUST marcarse como actual en la portada, en las
vistas por tipo y en las fichas y altas de cuadros compartidos, duelos, ligas y torneos en vivo. La barra MUST caber sin desbordar ni cortar textos
desde 1024 px, en español y en inglés, con sesión y sin ella.

#### Scenario: En la portada de Torneos
- **WHEN** se está en `/es/tournaments`
- **THEN** el enlace "Torneos" tiene `aria-current="page"`

#### Scenario: En la ficha de un duelo
- **WHEN** se está en `/es/duels/<id>`
- **THEN** el enlace "Torneos" tiene `aria-current="page"`
