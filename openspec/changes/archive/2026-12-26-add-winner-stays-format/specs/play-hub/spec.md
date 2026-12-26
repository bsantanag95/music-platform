## MODIFIED Requirements

### Requirement: Vistas por tipo de Torneos

El sistema SHALL ofrecer una vista pública con el listado completo de cada tipo: cuadros (`/tournaments/brackets`), «El que gana sigue» (`/tournaments/winner-stays`), en vivo (`/live`),
enfrentamientos (`/duels`) y ligas (`/leagues`). La portada y las cinco vistas MUST compartir unas pestañas hechas de enlaces, en el orden Todo,
En vivo, Cuadros, El que gana sigue, Enfrentamientos y Ligas, con la actual marcada con `aria-current="page"`. Cada vista MUST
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

### Requirement: Crear desde Torneos

Torneos SHALL ofrecer en la portada y en sus vistas un único acceso "Crear" con cinco opciones, cada una con una línea que la explica: cuadro, «El que
gana sigue», torneo en vivo, liga y enfrentamiento. El menú MUST operarse con teclado y cerrarse con Escape. Cada opción MUST llevar a su propio editor: cuadro, a
`/brackets/new`; «El que gana sigue», a `/winner-stays/new`; en vivo, a `/live/new`; liga, a `/leagues/new`; enfrentamiento, a `/duels/new`, que pide elegir el primer lado. Sin sesión,
las cinco MUST llevar a entrar.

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

### Requirement: Los más coronados
La vista Cuadros de Torneos SHALL mostrar, sin filtros ni búsqueda activos, el bloque «Los más coronados»: por tipo de participante
(artistas, discos, canciones), los que más veces fueron campeones en los cuadros terminados de los torneos con página y al menos 3
jugadas, con sus veces campeón, finales y torneos, y un enlace a su ficha. Solo SHALL entrar quien aparece en al menos 2 de esos torneos y
fue campeón al menos una vez. Los torneos «El que gana sigue» SHALL NOT contar. El orden SHALL ser veces campeón, luego finales, luego porcentaje de cruces ganados. Las cifras SHALL contar
los cuadros de cualquier audiencia, sin nombres, y SHALL NOT decir quién coronó a nadie. «Ver todo» SHALL llevar a una página con los 50
primeros del tipo elegido. Sin nadie que pase el umbral, el bloque SHALL NOT mostrarse.

#### Scenario: Ranking por títulos
- **WHEN** un disco fue campeón 7 veces en 3 torneos y otro 5 veces en 2
- **THEN** el primero aparece antes, con «7 veces campeón» y «en 3 torneos»

#### Scenario: Un solo torneo
- **WHEN** una canción ganó 20 cuadros de un único torneo
- **THEN** no aparece en el ranking

#### Scenario: Elegir el tipo
- **WHEN** alguien elige «Canciones» en el bloque
- **THEN** ve el ranking de canciones y «Ver todo» lleva a la página completa de canciones

#### Scenario: Con filtros
- **WHEN** la lista de Cuadros tiene una búsqueda o un filtro activo
- **THEN** el bloque no se muestra

#### Scenario: Otro formato
- **WHEN** un disco fue campeón 10 veces, todas en torneos «El que gana sigue»
- **THEN** no aparece en el ranking
