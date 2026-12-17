## ADDED Requirements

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
siempre están abiertos; un torneo en vivo y una liga, según su calendario. SHALL filtrar por artistas, discos o canciones con `?type=`, y por familia
de género con `?genre=`. Un torneo pertenece a una familia si al menos la mitad de sus participantes la tiene, según el artista, el disco o el
artista principal de la canción. MUST ofrecer solo las familias con resultados en los demás filtros, y ninguna si son menos de dos. Los filtros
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

## MODIFIED Requirements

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

### Requirement: Vistas por tipo de Torneos

El sistema SHALL ofrecer una vista pública con el listado completo de cada tipo: cuadros (`/tournaments/brackets`), en vivo (`/live`),
enfrentamientos (`/duels`) y ligas (`/leagues`). La portada y las cuatro vistas MUST compartir unas pestañas hechas de enlaces, en el orden Todo,
En vivo, Cuadros, Enfrentamientos y Ligas, con la actual marcada con `aria-current="page"`. Cada vista MUST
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
