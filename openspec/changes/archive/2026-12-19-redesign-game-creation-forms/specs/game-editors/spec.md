## MODIFIED Requirements

### Requirement: Un editor independiente por juego
Cuadro, tier list y Top SHALL tener cada uno su propia página de alta, con sesión y en inglés: `/<locale>/brackets/new`,
`/<locale>/tier-lists/new` y `/<locale>/tops/new`. Cada página SHALL mostrar solo el formulario de su juego, con su título, su descripción y un
enlace de vuelta, sin los formularios de los otros. Tier list y Top SHALL volver a Mis juegos; el cuadro, como el torneo en vivo y la liga, a Torneos y a su
vista de cuadros. Sin sesión SHALL llevar a entrar.

#### Scenario: Un solo formulario
- **WHEN** alguien con sesión abre `/es/tier-lists/new`
- **THEN** ve el formulario de tier list y ningún otro

#### Scenario: Volver desde el cuadro
- **WHEN** alguien con sesión abre `/es/brackets/new`
- **THEN** la ruta enlaza a Torneos y a Cuadros

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/brackets/new`
- **THEN** es redirigido al inicio de sesión
