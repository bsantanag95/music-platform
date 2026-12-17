## MODIFIED Requirements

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

## ADDED Requirements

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
