## ADDED Requirements

### Requirement: Empezar un enfrentamiento sin lado fijado
`/<locale>/duels/new` sin `a` SHALL ofrecer, con sesión, elegir el tipo (artista, disco o canción) y buscar el primer lado entre el catálogo ya
guardado; elegirlo SHALL llevar a `/<locale>/duels/new?a=<tipo>:<id>`, donde se elige el otro lado. Sin sesión SHALL llevar a entrar y volver
aquí. Con `a` presente pero inválido SHALL responder con la página 404 del sitio.

#### Scenario: Empezar desde el menú Crear
- **WHEN** alguien con sesión abre `/es/duels/new`, elige «Disco» y toca un disco de los resultados
- **THEN** llega a `/es/duels/new?a=release-group:<id>` con ese disco fijado

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/duels/new`
- **THEN** es redirigido al inicio de sesión

#### Scenario: Lado inválido
- **WHEN** se abre `/es/duels/new?a=otra-cosa`
- **THEN** se muestra la página 404
