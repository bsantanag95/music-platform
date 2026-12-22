# profile-tournaments Specification

## Purpose
Lo que una persona creó en Torneos (cuadros según su audiencia, torneos en vivo, ligas y enfrentamientos) en la sección «Torneos» de su perfil y en `/users/<nombre>/games`, con imagen, estado y un enlace a cada uno.
## Requirements
### Requirement: Torneos en el perfil
El perfil SHALL mostrar en «Torneos» lo que la persona creó y quien mira puede ver: sus cuadros según su audiencia (los que armó y los que jugó con
"Arma la tuya"), y sus torneos en vivo, ligas y duelos, lo más reciente primero y hasta 6, con el total y un enlace a todos. Cada uno SHALL verse con
imagen (su campeón, hasta cuatro participantes o los dos lados de un duelo), su tipo, su título y su estado (campeón, «Se vota ahora», por empezar o lo que
falta), y SHALL ser un único enlace a su página. Lo que la persona solo votó y sus tier lists y Tops no SHALL mostrarse. Un perfil privado, un cuadro
"Solo yo" o lo oculto por moderación no SHALL mostrarse a quien no puede verlo. Sin juegos visibles, la sección no SHALL mostrarse a una visita.

#### Scenario: Cuadro público
- **WHEN** alguien abre el perfil público de Ana, que tiene un cuadro público completo
- **THEN** ve el cuadro con su campeón, y la tarjeta lleva a la página del cuadro, desde donde se llega a su torneo

#### Scenario: Cuadro para seguidores
- **WHEN** alguien que no sigue a Ana abre su perfil y Ana tiene un cuadro solo para seguidores
- **THEN** no ve ese cuadro

#### Scenario: Torneo en vivo, liga y duelo
- **WHEN** alguien abre el perfil público de Ana, que creó un torneo en vivo en curso, una liga y un duelo
- **THEN** los ve en «Torneos» con sus imágenes; el torneo en vivo dice «Se vota ahora» y cada tarjeta lleva a su página

#### Scenario: Más de seis
- **WHEN** Ana creó nueve juegos visibles
- **THEN** la sección muestra los 6 más recientes, el total 9 y «Ver todo»

#### Scenario: Perfil privado
- **WHEN** alguien que no puede ver el perfil privado de Ana lo abre
- **THEN** no ve sus juegos, tampoco sus torneos en vivo, ligas ni duelos

#### Scenario: Oculto por moderación
- **WHEN** moderación ocultó una liga de Ana
- **THEN** una visita no la ve; Ana la ve marcada como oculta

#### Scenario: Lo votado no cuenta
- **WHEN** Ana votó en un duelo que abrió otra persona
- **THEN** ese duelo no aparece en el perfil de Ana

### Requirement: Todos los juegos de una persona
`/users/<nombre>/games` SHALL listar todos los juegos que la sección «Torneos» mostraría a quien mira, con las mismas tarjetas, pestañas por tipo con su
cuenta y paginación. Para un perfil que quien mira no puede ver SHALL responder como las demás páginas del perfil.

#### Scenario: Filtrar por tipo
- **WHEN** alguien abre `/users/ana/games` y elige «Ligas»
- **THEN** ve solo las ligas de Ana, y la pestaña dice cuántas son

#### Scenario: Perfil privado
- **WHEN** alguien que no puede ver el perfil de Ana abre `/users/ana/games`
- **THEN** no ve ningún juego

### Requirement: La dueña en «Torneos»
La dueña del perfil SHALL ver en «Torneos» un acceso para crear un juego, la audiencia de cada cuadro y lo oculto por moderación marcado. Sin juegos, SHALL
ver un aviso con ese acceso.

#### Scenario: Sin juegos
- **WHEN** Ana, sin juegos, abre su perfil
- **THEN** ve la sección «Torneos» con un aviso y «Crear»

#### Scenario: Audiencia de un cuadro
- **WHEN** Ana abre su perfil y tiene un cuadro solo para seguidores
- **THEN** la tarjeta lo dice

### Requirement: Créditos de las fotos en «Torneos»
Las fotos de artista de la sección y de la página SHALL tener su autor y licencia en un desplegable «Créditos de las fotos».

#### Scenario: Fotos con crédito
- **WHEN** la sección muestra la foto de un artista
- **THEN** el desplegable bajo la sección tiene su autor y licencia

