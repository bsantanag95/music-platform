# play-hub Specification

## Purpose
Sección Torneos (`/tournaments`): portada con lo que se juega ahora y vistas completas de cuadros, enfrentamientos, ligas y torneos en vivo, con accesos para crear los propios.
## Requirements
### Requirement: Portada de Torneos

El sistema SHALL ofrecer una página pública `/<locale>/tournaments` que reúna lo que se vota y se compite. Arriba MUST destacar un torneo en
vivo que ya empezó y el duelo del momento (el primero del orden de enfrentamientos); si falta uno, el otro ocupa todo el ancho, y si faltan los
dos la zona MUST omitirse. Debajo MUST mostrar estantes de cuadros con página, ordenados por jugadas y luego por los más recientes;
enfrentamientos directos, primero los más votados de los últimos 7 días y después los más votados de siempre; y ligas en curso. El duelo del momento MUST NOT
repetirse en su estante si hay otros. Cada estante MUST
mostrar como máximo 12 elementos, MUST enlazar a su vista completa, MUST omitirse si está vacío y MUST respetar la visibilidad de cada objeto. La
portada MUST NOT incluir tier lists ni Tops.

#### Scenario: Estantes con contenido
- **WHEN** hay un torneo con página, un duelo con votos y una liga en curso
- **THEN** la portada muestra los estantes Cuadros, Enfrentamientos y Ligas, cada uno con "Ver todos" hacia su vista

#### Scenario: Torneo sin cuadros públicos
- **WHEN** un torneo no tiene ningún cuadro público visible
- **THEN** no aparece en el estante de cuadros

#### Scenario: Duelos de la semana primero
- **WHEN** un duelo tiene votos de los últimos 7 días y otro solo votos antiguos, más numerosos
- **THEN** el duelo con votos recientes aparece antes

#### Scenario: Sin torneo en vivo
- **WHEN** ningún torneo en vivo está en curso y hay un duelo
- **THEN** el duelo del momento ocupa todo el ancho de la zona destacada

#### Scenario: Nada para votar
- **WHEN** no hay torneos con página, duelos, ligas ni torneos en vivo
- **THEN** la página muestra un estado vacío con el acceso para crear

### Requirement: Crear desde Torneos

Torneos SHALL ofrecer en la portada y en sus vistas un único acceso "Crear" con cuatro opciones, cada una con una línea que la explica: cuadro, torneo
en vivo, liga y enfrentamiento. El menú MUST operarse con teclado y cerrarse con Escape. Cuadro MUST llevar a `/me/cards` con el formulario del
cuadro primero; en vivo y liga, a su alta; enfrentamiento, a la búsqueda con la indicación de usar «Enfrentar con…», porque un duelo siempre parte
de uno de sus lados. Sin sesión, cuadro, en vivo y liga MUST llevar a entrar.

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión elige "Cuadro"
- **THEN** va a la página de entrada

#### Scenario: Formulario elegido
- **WHEN** alguien con sesión elige "Cuadro"
- **THEN** llega a `/me/cards` con el formulario del cuadro a la vista y los demás plegados

### Requirement: Vistas por tipo de Torneos

El sistema SHALL ofrecer una vista pública con el listado completo de cada tipo: cuadros (`/tournaments/brackets`), en vivo (`/live`),
enfrentamientos (`/duels`) y ligas (`/leagues`). La portada y las cuatro vistas MUST compartir unas pestañas hechas de enlaces, en el orden Todo,
En vivo, Cuadros, Enfrentamientos y Ligas, con la actual marcada con `aria-current="page"`. Cada vista MUST usar el orden y la visibilidad de su
estante, paginar de a 24 con `?page=` y filtrar por artistas, discos o canciones con `?type=`; un valor inválido MUST tratarse como el predeterminado
y una página más allá de la última MUST mostrar la última. Una vista sin resultados MUST decirlo y ofrecer crear.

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

### Requirement: Dirección anterior de Jugar

`/<locale>/play` SHALL redirigir de forma permanente (308) a `/<locale>/tournaments`, conservando el idioma. Ningún enlace del sitio MUST apuntar a
`/play`.

#### Scenario: Enlace compartido antes del cambio
- **WHEN** se abre `/en/play`
- **THEN** se llega a `/en/tournaments`

### Requirement: Mis juegos desde Torneos

Con sesión, la portada de Torneos y sus vistas SHALL enlazar a Mis juegos junto a "Crear". Sin sesión MUST NOT mostrarlo. El menú "Crear" de
Torneos conserva sus cuatro opciones.

#### Scenario: Con sesión
- **WHEN** alguien con sesión abre `/es/leagues`
- **THEN** ve el enlace a `/es/me/games`

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/tournaments`
- **THEN** no ve ese enlace

