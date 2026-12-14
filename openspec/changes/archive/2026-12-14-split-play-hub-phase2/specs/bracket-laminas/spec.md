## MODIFIED Requirements

### Requirement: El cuadro como Lámina de autor
Un cuadro personal SHALL ser una Lámina de autor (`user_list` con `kind = 'bracket'`) de 4, 8, 16, 32 o 64
participantes de un solo tipo: artistas, discos o canciones. SHALL tener título, dueño y audiencia como las demás
Láminas, nacer "Solo yo" (lo impone el servidor), aparecer en Mis juegos (`/me/games`) y quedar fuera de las superficies de listas
comunes. El tamaño SHALL guardarse en la Lámina con un `CHECK` en la base.

#### Scenario: Crear un cuadro de 16 artistas
- **WHEN** una persona crea un cuadro de 16 artistas
- **THEN** queda una Lámina de tipo cuadro, de 16, con audiencia "Solo yo"

#### Scenario: Tamaño inválido
- **WHEN** alguien intenta crear un cuadro de 12
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`

#### Scenario: No aparece entre las listas
- **WHEN** se abre `/lists`
- **THEN** ningún cuadro aparece entre las listas de la comunidad
