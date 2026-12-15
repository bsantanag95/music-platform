## MODIFIED Requirements

### Requirement: Entrada desde el catálogo
Las páginas de artista, disco y canción SHALL ofrecer "Enfrentar con…" como un botón «VS» (con ese texto como nombre
accesible y `title`), que abre la creación de un duelo con esa entidad fijada en un lado y un buscador del mismo tipo para el
otro. Confirmar SHALL llevar a la página del duelo, nuevo o existente.

#### Scenario: Enfrentar desde un artista
- **WHEN** una persona elige "Enfrentar con…" en la página de Chappell Roan y luego elige a Sabrina Carpenter
- **THEN** llega a la página del duelo entre ambas

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión elige "Enfrentar con…"
- **THEN** se le pide entrar y, al hacerlo, vuelve a la creación con el mismo lado fijado
