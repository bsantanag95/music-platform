## MODIFIED Requirements

### Requirement: Vistas por tipo de Torneos

El sistema SHALL ofrecer una vista pública con el listado completo de cada tipo: cuadros (`/tournaments/brackets`), «El que gana sigue» (`/tournaments/winner-stays`), «Canción por canción» (`/tournaments/versus`), en vivo (`/live`),
enfrentamientos (`/duels`) y ligas (`/leagues`). La portada y las seis vistas MUST compartir unas pestañas hechas de enlaces, en el orden Todo,
En vivo, Cuadros, El que gana sigue, Canción por canción, Enfrentamientos y Ligas, con la actual marcada con `aria-current="page"`. Cada vista MUST
usar la lista de torneos limitada a su formato, con sus mismos filtros, orden y páginas de 24 con `?page=`. Un valor inválido MUST tratarse como el
predeterminado y una página más allá de la última MUST mostrar la última. Las pestañas MUST mostrar cuántos torneos hay de cada formato con los
filtros puestos, destacados incluidos, y MUST conservar esos filtros en sus enlaces. Una vista sin ningún torneo MUST decirlo y ofrecer crear.

#### Scenario: Más de doce
- **WHEN** hay 30 enfrentamientos directos y se abre `/es/duels?page=2`
- **THEN** se ven los 6 que faltan, sin repetir ninguno de la primera página

#### Scenario: Filtro por tipo
- **WHEN** se elige "Canciones" en la vista de cuadros
- **THEN** la dirección lleva `?type=recording`, solo aparecen cuadros de canciones y la paginación conserva el filtro

#### Scenario: Parámetros inválidos
- **WHEN** se abre `/es/leagues?page=abc&type=otro`
- **THEN** se ve la primera página sin filtro

#### Scenario: Partidos de liga y en vivo
- **WHEN** un duelo pertenece a una liga o a un torneo en vivo
- **THEN** no aparece en la vista de enfrentamientos

#### Scenario: Cambiar de formato con filtros
- **WHEN** en la portada se busca "Radiohead" y se elige la pestaña Enfrentamientos
- **THEN** se abre `/es/duels?q=Radiohead` con los enfrentamientos que coinciden, y cada pestaña dice cuántos hay de su formato

#### Scenario: El que gana sigue
- **WHEN** hay 5 cuadros y 2 torneos «El que gana sigue» con página
- **THEN** la vista Cuadros muestra solo los 5, la de «El que gana sigue» los 2, y cada pestaña dice su número

#### Scenario: Canción por canción
- **WHEN** hay 3 torneos «Canción por canción» con página
- **THEN** su vista muestra solo esos 3, y la de Cuadros no los incluye

### Requirement: Crear desde Torneos

Torneos SHALL ofrecer en la portada y en sus vistas un único acceso "Crear" con seis opciones, cada una con una línea que la explica: cuadro, «El que
gana sigue», «Canción por canción», torneo en vivo, liga y enfrentamiento. El menú MUST operarse con teclado y cerrarse con Escape. Cada opción MUST llevar a su propio editor: cuadro, a
`/brackets/new`; «El que gana sigue», a `/winner-stays/new`; «Canción por canción», a `/versus/new`; en vivo, a `/live/new`; liga, a `/leagues/new`; enfrentamiento, a `/duels/new`, que pide elegir el primer lado. Sin sesión,
las seis MUST llevar a entrar.

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión elige "Cuadro"
- **THEN** va a la página de entrada

#### Scenario: Formulario elegido
- **WHEN** alguien con sesión elige "Cuadro"
- **THEN** llega a `/brackets/new` con solo el formulario del cuadro

#### Scenario: Enfrentamiento
- **WHEN** alguien con sesión elige "Enfrentamiento"
- **THEN** llega a `/duels/new`, no a la búsqueda

#### Scenario: El que gana sigue
- **WHEN** alguien con sesión elige "El que gana sigue"
- **THEN** llega a `/winner-stays/new` con solo ese formulario

#### Scenario: Canción por canción
- **WHEN** alguien con sesión elige "Canción por canción"
- **THEN** llega a `/versus/new` con solo ese formulario
