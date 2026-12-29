# play-hub Specification

## Purpose
Sección Torneos (`/tournaments`): portada con lo que se juega ahora y vistas completas de cuadros, enfrentamientos, ligas y torneos en vivo, con accesos para crear los propios.
## Requirements
### Requirement: Portada de Torneos

El sistema SHALL ofrecer una página pública `/<locale>/tournaments` que reúna lo que se vota y se compite. Arriba MUST mostrar una tanda de
duelos y, al lado, un torneo en vivo que se esté votando o, si no hay, un cuadro destacado; si falta uno de los dos lados, el otro ocupa todo
el ancho, y si faltan los dos la zona MUST omitirse. Debajo MUST mostrar la lista de
torneos con los cuatro formatos. Sin filtros, la lista MUST NOT repetir lo destacado arriba y MUST omitirse si no queda nada más. La portada MUST
respetar la visibilidad de cada objeto y MUST NOT incluir tier lists ni Tops.

#### Scenario: Estantes con contenido
- **WHEN** hay más torneos con página y duelos que los destacados, y una liga en curso
- **THEN** la lista los muestra juntos, sin los destacados

#### Scenario: Un solo duelo y un solo cuadro
- **WHEN** existen un duelo y un cuadro con página, y nada más
- **THEN** los dos se ven una sola vez, en la zona destacada, y no hay lista

#### Scenario: Torneo sin cuadros públicos
- **WHEN** un torneo no tiene ningún cuadro público visible
- **THEN** no aparece en la lista ni destacado

#### Scenario: Duelos de la semana primero
- **WHEN** un duelo tiene votos de los últimos 7 días y otro solo votos antiguos, más numerosos, y ninguno está destacado
- **THEN** el duelo con votos recientes aparece antes en la lista

#### Scenario: Sin torneo en vivo
- **WHEN** no hay torneos en vivo abiertos ni cuadros con página, y hay un duelo
- **THEN** la tanda ocupa todo el ancho de la zona destacada

#### Scenario: Nada para votar
- **WHEN** no hay torneos con página, duelos, ligas ni torneos en vivo
- **THEN** la página muestra un estado vacío con el acceso para crear

### Requirement: Crear desde Torneos

Torneos SHALL ofrecer en la portada y en sus vistas un único acceso "Crear" con seis opciones, cada una con una línea que la explica: cuadro, «El que
gana sigue», «Canción por canción», torneo en vivo, liga y enfrentamiento. El menú MUST operarse con teclado y cerrarse con Escape. Cada opción MUST llevar a su propio editor: cuadro, a
`/brackets/new`; «El que gana sigue», a `/winner-stays/new`; «Canción por canción», a `/versus/new`; en vivo, a `/live/new`; liga, a `/leagues/new`; enfrentamiento, a `/duels/new`, que pide elegir el primer lado. Sin sesión,
las seis MUST llevar a entrar. Las opciones MUST ir en dos grupos con título, «Para jugar tú» (cuadro, «El que gana sigue», «Canción por canción» y, en
Mis juegos, tier list y Top) y «Con la comunidad» (en vivo, liga, enfrentamiento), con una línea corta cada una, para que el menú entre en la pantalla;
si no cabe, MUST desplazarse por dentro (fix/compact-create-menu).

#### Scenario: Grupos del menú
- **WHEN** alguien abre "Crear"
- **THEN** ve «Para jugar tú» y «Con la comunidad», cada opción con una sola línea, y «Enfrentamiento» a la vista sin desplazar la página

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

### Requirement: Dirección anterior de Jugar

`/<locale>/play` SHALL redirigir de forma permanente (308) a `/<locale>/tournaments`, conservando el idioma. Ningún enlace del sitio MUST apuntar a
`/play`.

#### Scenario: Enlace compartido antes del cambio
- **WHEN** se abre `/en/play`
- **THEN** se llega a `/en/tournaments`

### Requirement: Mis juegos desde Torneos

Con sesión, la portada de Torneos y sus vistas SHALL enlazar a Mis juegos junto a "Crear". Sin sesión MUST NOT mostrarlo. El menú "Crear" de
Torneos conserva sus seis opciones.

#### Scenario: Con sesión
- **WHEN** alguien con sesión abre `/es/leagues`
- **THEN** ve el enlace a `/es/me/games`

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/tournaments`
- **THEN** no ve ese enlace

### Requirement: Tanda de duelos

La tanda SHALL tener hasta 5 enfrentamientos directos, los más activos primero, y mostrarlos de a uno, con los lados uno junto al otro en pantallas
anchas y apilados en el teléfono. Con sesión MUST excluir los que esa cuenta ya votó o descartó. Tras votar SHALL mostrar el reparto y la opción de
pasar al siguiente, que MUST NOT activarse sola. Con sesión, «No conozco a ninguno» descarta el duelo y pasa al siguiente; sin sesión, «Siguiente
duelo» avanza sin guardar nada, y tocar un lado invita a entrar con la intención de votarlo. Con más de un duelo SHALL indicarse la posición. Al
terminar SHALL enlazar a la vista de enfrentamientos, o a crear uno si no hay más. Si hay duelos pero la cuenta ya los votó o descartó todos, SHALL
mostrarse ese mismo final. Filtrar la lista de
torneos MUST NOT cambiar los duelos de la tanda ni la posición.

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

#### Scenario: Filtrar a mitad de la tanda
- **WHEN** alguien va por el tercer duelo y cambia un filtro de la lista
- **THEN** sigue viendo el tercer duelo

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

### Requirement: Lista de torneos

El sistema SHALL listar cuadros con página, enfrentamientos directos, torneos en vivo y ligas en una lista común, de a 24 por página. Cada elemento
MUST mostrar dos participantes con su imagen o sus iniciales, el título, el formato, qué compite, cuándo cierra o empieza si tiene fecha, y sus
votos o jugadas; uno terminado MUST decir quién ganó. Con sesión, un enfrentamiento ya votado MUST indicarlo. La lista MUST permitir ver el autor
y la licencia de las fotos de artista que muestra. Un partido de liga o un cruce en vivo MUST NOT aparecer suelto, y MUST NOT aparecer nada que
su propia página no muestre.

#### Scenario: Formatos mezclados
- **WHEN** hay un cuadro, un duelo, una liga y un torneo en vivo abiertos que no están destacados
- **THEN** los cuatro aparecen en la misma lista, cada uno con su formato y un enlace a su página

#### Scenario: Créditos
- **WHEN** la página de la lista muestra fotos de artistas
- **THEN** «Créditos de las fotos» nombra al autor y la licencia de cada una

#### Scenario: Objeto oculto
- **WHEN** un torneo en vivo o una liga está oculto por moderación
- **THEN** no aparece en la lista ni se cuenta en las pestañas

### Requirement: Buscar torneos

La lista SHALL poder buscarse con `?q=` desde 2 caracteres, sin distinguir tildes ni mayúsculas. Un torneo coincide si cada palabra está en su
título visible, en el nombre de un participante o en el del artista de un disco o canción participante. Una búsqueda MUST NOT encontrar un cuadro
por un título que no es público.

#### Scenario: Por artista
- **WHEN** se busca "radiohead" y hay un duelo de Radiohead y un cuadro con una canción de Radiohead
- **THEN** aparecen los dos

#### Scenario: Sin tildes
- **WHEN** se busca "motley crue"
- **THEN** aparecen los torneos con Mötley Crüe

#### Scenario: Título privado
- **WHEN** se busca una palabra que solo está en el título del cuadro original, que ya no es público
- **THEN** ese torneo no aparece

### Requirement: Filtrar por estado, tipo y género

La lista SHALL filtrar por estado con `?state=`: abiertos, próximos, terminados o todos; por defecto, abiertos. Un cuadro y un enfrentamiento directo
siempre están abiertos; un torneo en vivo y una liga, según su calendario. SHALL filtrar por artistas, músicos, discos o canciones con
`?type=`, y por familia de género con `?genre=`. «Músicos» son los torneos con instrumento y «Artistas», los de artistas sin él. Un torneo pertenece a una familia si al menos la mitad de sus participantes la tiene, según el artista, el disco o el
artista principal de la canción. MUST ofrecer solo las familias con resultados en los demás filtros, y ninguna si son menos de dos. Las escenas ofrecidas MUST ir en su propia fila,
«Escena», aparte de la fila «Género», con el mismo parámetro: elegir una reemplaza a la otra. Los filtros
MUST combinarse, MUST vivir en la dirección, MUST poder quitarse juntos y MUST funcionar sin JavaScript. Cambiar uno MUST volver a la primera
página. Con 12 torneos o menos en total y sin filtros en la dirección, los controles MUST omitirse.

#### Scenario: Terminados
- **WHEN** se elige "Terminados"
- **THEN** aparecen los torneos en vivo y las ligas que terminaron, con su ganador, y ningún cuadro ni enfrentamiento

#### Scenario: Género por mayoría
- **WHEN** un cuadro de 8 artistas tiene 4 con géneros de la familia metal y 1 con géneros de la familia pop
- **THEN** aparece al filtrar por metal y no al filtrar por pop

#### Scenario: Sin resultados en este estado
- **WHEN** no hay torneos en vivo abiertos y uno empieza mañana
- **THEN** la vista En vivo lo dice y enlaza a los próximos

#### Scenario: Poco contenido
- **WHEN** hay 5 torneos en total
- **THEN** se ven sin búsqueda ni filtros

#### Scenario: Músicos
- **WHEN** hay un cuadro de guitarristas y uno de artistas y se elige «Músicos»
- **THEN** aparece solo el de guitarristas, con su instrumento a la vista

#### Scenario: Escenas en su fila
- **WHEN** hay torneos de la familia pop y de la escena K-pop y Corea
- **THEN** la fila «Género» ofrece Pop y la fila «Escena», K-pop y Corea

### Requirement: Ordenar la lista

La lista SHALL ordenarse por fecha, por actividad o por creación con `?sort=`; por defecto, por fecha. Por fecha, los abiertos con cierre van primero,
el que cierra antes arriba, seguidos de los que no cierran por actividad; los próximos, el que empieza antes; los terminados, el más reciente; con
todos los estados, en ese orden. El cierre MUST ser el de la ronda o la jornada en curso. Por actividad cuentan los votos o jugadas de los últimos
7 días y después el total.

#### Scenario: Cierra antes
- **WHEN** hay una liga cuya jornada cierra hoy, un torneo en vivo cuya ronda cierra mañana y un cuadro
- **THEN** aparecen en ese orden, con el cuadro bajo «Sin fecha de cierre»

#### Scenario: Más activos
- **WHEN** se elige "Más activos" y un cuadro tiene 5 jugadas de esta semana y otro 40 antiguas
- **THEN** el primero aparece antes

### Requirement: Torneo oficial en la zona destacada

La zona destacada de la portada de Torneos SHALL dar prioridad a un torneo oficial publicado hace menos de 30 días sobre el cuadro destacado
habitual; el torneo en vivo en curso conserva la prioridad sobre ambos. Con sesión, el oficial MUST ser uno en el que quien mira todavía no
tiene cuadro; sin sesión, el publicado más recientemente. El torneo destacado MUST NOT repetirse en la lista de abajo cuando no hay filtros.

#### Scenario: Oficial por jugar
- **WHEN** hay un torneo oficial publicado hace 5 días y un cuadro muy jugado de la semana, y no hay torneo en vivo abierto
- **THEN** la zona destacada muestra el torneo oficial

#### Scenario: Torneo en vivo en curso
- **WHEN** hay un torneo en vivo abierto y un torneo oficial reciente
- **THEN** la zona destacada muestra el torneo en vivo y el oficial queda en la lista

#### Scenario: Sin oficial reciente
- **WHEN** el último torneo oficial se publicó hace 40 días
- **THEN** la zona destacada muestra el cuadro habitual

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

### Requirement: Los más coronados por género
La página completa de «Los más coronados» SHALL permitir filtrar el ranking de un tipo por familia de género. Un participante SHALL entrar en
una familia si una de sus 3 primeras etiquetas de estilo pertenece a ella, con el mismo umbral y el mismo orden que el ranking completo, y el
puesto SHALL calcularse dentro del género. Solo SHALL ofrecerse las familias con alguien en el ranking de ese tipo, y las escenas SHALL ir
en una fila aparte de los demás géneros.

#### Scenario: Discos de metal
- **WHEN** alguien abre los más coronados de Discos y elige Metal
- **THEN** ve solo los discos con una etiqueta de metal entre sus 3 primeras, numerados desde 1

#### Scenario: Género sin nadie
- **WHEN** se pide un género en el que nadie de ese tipo pasa el umbral
- **THEN** la página muestra el estado vacío y permite volver a «Todos»

