# play-hub Specification

## Purpose
Sección Torneos (`/tournaments`): portada con lo que se juega ahora y vistas completas de cuadros, enfrentamientos, ligas y torneos en vivo, con accesos para crear los propios.
## Requirements
### Requirement: Portada de Torneos

El sistema SHALL ofrecer una página pública `/<locale>/tournaments` que reúna lo que se vota y se compite. Arriba MUST mostrar una tanda de
duelos y, al lado, un torneo en vivo que se esté votando o, si no hay, un cuadro destacado; si falta uno de los dos lados, el otro ocupa todo
el ancho, y si faltan los dos la zona MUST omitirse. Debajo MUST mostrar estantes de cuadros con página, ordenados por jugadas y luego por los
más recientes; enfrentamientos directos, primero los más votados de los últimos 7 días y después los más votados de siempre; y ligas en curso.
Un estante MUST NOT repetir lo destacado arriba. Cada estante MUST mostrar como máximo 12 elementos, MUST enlazar a su vista completa, MUST
omitirse si está vacío y MUST respetar la visibilidad de cada objeto. La portada MUST NOT incluir tier lists ni Tops.

#### Scenario: Estantes con contenido
- **WHEN** hay más torneos con página y duelos que los destacados, y una liga en curso
- **THEN** la portada muestra los estantes Cuadros, Enfrentamientos y Ligas, cada uno con "Ver todos" hacia su vista

#### Scenario: Un solo duelo y un solo cuadro
- **WHEN** existen un duelo y un cuadro con página, y nada más
- **THEN** los dos se ven una sola vez, en la zona destacada, y no hay estantes

#### Scenario: Torneo sin cuadros públicos
- **WHEN** un torneo no tiene ningún cuadro público visible
- **THEN** no aparece en el estante de cuadros ni destacado

#### Scenario: Duelos de la semana primero
- **WHEN** un duelo tiene votos de los últimos 7 días y otro solo votos antiguos, más numerosos
- **THEN** el duelo con votos recientes aparece antes

#### Scenario: Sin torneo en vivo
- **WHEN** no hay torneos en vivo abiertos ni cuadros con página, y hay un duelo
- **THEN** la tanda ocupa todo el ancho de la zona destacada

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

### Requirement: Tanda de duelos

La tanda SHALL tener hasta 5 enfrentamientos directos en el orden de su estante y mostrarlos de a uno, con los lados uno junto al otro en pantallas
anchas y apilados en el teléfono. Con sesión MUST excluir los que esa cuenta ya votó o descartó. Tras votar SHALL mostrar el reparto y la opción de
pasar al siguiente, que MUST NOT activarse sola. Con sesión, «No conozco a ninguno» descarta el duelo y pasa al siguiente; sin sesión, «Siguiente
duelo» avanza sin guardar nada, y tocar un lado invita a entrar con la intención de votarlo. Con más de un duelo SHALL indicarse la posición. Al
terminar SHALL enlazar a la vista de enfrentamientos, o a crear uno si no hay más. Si hay duelos pero la cuenta ya los votó o descartó todos, SHALL
mostrarse ese mismo final.

#### Scenario: Votar y seguir
- **WHEN** quien tiene sesión vota el primero de 5 duelos y elige «Siguiente duelo»
- **THEN** ve antes el reparto del primero y después el segundo, con la posición «2 de 5»

#### Scenario: Duelo ya votado
- **WHEN** quien mira ya votó el duelo más votado de la semana
- **THEN** la tanda empieza por el siguiente que no votó

#### Scenario: Recorrer sin sesión
- **WHEN** alguien sin sesión elige «Siguiente duelo»
- **THEN** ve el siguiente y no se registra ningún voto ni descarte

#### Scenario: Todo votado
- **WHEN** la cuenta ya votó todos los duelos
- **THEN** ve el final de la tanda con su enlace, no un hueco

### Requirement: Cuadro destacado

Sin un torneo en vivo abierto, la portada SHALL destacar un cuadro con página: el que más se jugó en los últimos 7 días, sin los que ya jugó quien
mira. Si ninguno llega a 3 jugadas en esa ventana, SHALL rotar cada día entre los 5 más jugados de siempre. Si ya jugó todos, SHALL aplicarse
la misma regla sin excluirlos, con un enlace al torneo en vez de la invitación a jugar. SHALL mostrar sus primeros cruces con los participantes y,
desde las jugadas mínimas, quién pasó según la comunidad y su campeón; antes, los lugares vacíos. MUST NOT revelar quién lo jugó.

#### Scenario: El más jugado de la semana
- **WHEN** un cuadro tuvo 6 jugadas esta semana y otro tiene más en total pero ninguna reciente
- **THEN** se destaca el primero, con «6 jugadas esta semana»

#### Scenario: Semana tranquila
- **WHEN** ningún cuadro llega a 3 jugadas en la semana y hay varios con página
- **THEN** el destacado cambia de un día a otro y es el mismo durante el día

#### Scenario: Con pocas jugadas
- **WHEN** el cuadro destacado tiene 1 jugada
- **THEN** se ven sus primeros cruces con los lugares siguientes vacíos y sin campeón

#### Scenario: Cuadro ya jugado
- **WHEN** quien mira ya jugó el más jugado y hay otro que no
- **THEN** se destaca el otro

### Requirement: Torneo en vivo destacado

Un torneo en vivo que se esté votando SHALL ocupar el lugar del cuadro destacado: el que termina antes, con su ronda, su cierre, hasta 4 cruces
abiertos y un enlace para votarlos en su página. Uno que no empezó o ya terminó MUST NOT destacarse.

#### Scenario: Torneo en vivo en curso
- **WHEN** un torneo en vivo está en cuartos de final
- **THEN** se ven sus cruces y su cierre en el lugar del cuadro, y el enlace lleva a `/live/<id>`

#### Scenario: Todavía no empieza
- **WHEN** el único torneo en vivo empieza mañana
- **THEN** se destaca un cuadro

### Requirement: Formatos sin contenido

Cuando no haya torneos en vivo por votar o por empezar, o no haya ligas en curso, la portada SHALL decir cuál falta y mostrar los cuatro formatos con
una línea que explica cada uno y su acceso para crearlo, con los mismos destinos que "Crear". Con los dos presentes MUST omitirse.

#### Scenario: Sin ligas ni en vivo
- **WHEN** hay duelos y cuadros, pero ni ligas ni torneos en vivo
- **THEN** la portada lo dice y ofrece crear cuadro, torneo en vivo, liga y enfrentamiento

#### Scenario: Hay de todo
- **WHEN** hay un torneo en vivo abierto y una liga en curso
- **THEN** la sección no aparece

### Requirement: Créditos de las fotos destacadas

La zona destacada SHALL permitir ver el autor y la licencia de toda foto de artista que muestre, incluidas las miniaturas del cuadro y del torneo
en vivo.

#### Scenario: Cuadro de artistas
- **WHEN** el cuadro destacado muestra fotos de artistas
- **THEN** «Créditos de las fotos» lista el autor y la licencia de cada una

