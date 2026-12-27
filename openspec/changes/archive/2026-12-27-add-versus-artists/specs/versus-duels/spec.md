## ADDED Requirements

### Requirement: Canciones de un artista
En un duelo de artistas por canciones, el alta SHALL proponer hasta 10 canciones de cada uno, de la mejor a la peor según la nota de quien crea y la media de la
casa, sin intros, interludios, títulos repetidos ni canciones de EP (salvo que tenga menos de 3 álbumes). SHALL poder agregarse cualquier canción abriendo los discos principales del artista, y quitarse las propuestas.
Las canciones de un disco sin pistas guardadas SHALL traerse al abrirlo. Los cruces SHALL armarse por fuerza (inicial), al azar o a mano.

#### Scenario: Agregar una canción
- **WHEN** quien crea abre un disco del artista y marca una canción
- **THEN** compite, y el máximo de cruces se recalcula

#### Scenario: Artista sin canciones guardadas
- **WHEN** se elige un artista del que no hay ninguna canción guardada
- **THEN** el alta lo dice y ofrece sus discos para elegirlas

### Requirement: Discos de un artista
En un duelo disco por disco, el alta SHALL listar los discos principales de cada artista y dejar quitar o poner cualquiera. Los EP SHALL proponerse fuera, diciéndolo,
salvo que sin ellos queden menos de 3 discos. SHALL cruzarlos por orden de
salida (inicial), por fuerza, al azar o a mano. El disco MUST votarse entero.

#### Scenario: Discografías de distinto largo
- **WHEN** un artista tiene 7 discos y el otro 12
- **THEN** el máximo es 7 y los 5 que sobran se ven como «Sin cruce»

#### Scenario: Un EP
- **WHEN** un artista tiene 9 álbumes y 4 EP
- **THEN** compiten los 9 álbumes, y los EP se ven sin marcar y pueden incluirse

### Requirement: Lo que es de los dos artistas
Una canción o un disco acreditado a los dos artistas MUST NOT competir, y el alta SHALL decirlo. Uno sin crédito del artista de su lado MUST NOT aceptarse.

#### Scenario: Colaboración
- **WHEN** una canción es de un artista con el otro de invitado
- **THEN** no se puede marcar para ninguno, y la API responde `VALIDATION_ERROR` si la recibe

### Requirement: Empezar desde la ficha de un artista
Al elegir otro artista en «Enfrentar con…», el sistema SHALL preguntar si se vota canción por canción, disco por disco o el artista entero. El artista entero SHALL llevar al
enfrentamiento directo del par; los otros, al alta con los dos artistas y ese modo puestos.

#### Scenario: Disco por disco
- **WHEN** en la ficha de Radiohead se elige Opeth y «Disco por disco»
- **THEN** se abre `/versus/new` con los dos artistas y sus discos

### Requirement: Elegir qué se enfrenta
El alta SHALL empezar por qué se enfrenta: dos discos canción por canción, dos artistas canción por canción o dos artistas disco por disco. Pasar de un modo de artistas al
otro SHALL conservar los artistas elegidos.

#### Scenario: Cambiar de canciones a discos
- **WHEN** hay dos artistas elegidos por canciones y se pasa a disco por disco
- **THEN** siguen los dos artistas, ahora con sus discos

## MODIFIED Requirements

### Requirement: Formato Canción por canción
El sistema SHALL ofrecer el formato «Canción por canción»: dos discos distintos se enfrentan en varios cruces, cada uno entre una canción de un disco y una
del otro. SHALL tener de 3 a 20 cruces. Cada cruce vale un punto para el disco de la canción elegida y gana el disco con más puntos. Una canción MUST NOT
aparecer en más de un cruce, y los cruces MUST ser los mismos para todos los que jueguen ese torneo. Los lados SHALL poder ser también dos artistas
distintos, que compiten por sus canciones o por sus discos enteros («Disco por disco»), con las mismas reglas.

#### Scenario: Marcador
- **WHEN** alguien elige 7 canciones de un disco y 5 del otro en un duelo de 12 cruces
- **THEN** gana el primero, 7 a 5

#### Scenario: Cruces independientes
- **WHEN** alguien cambia su voto del cruce 3 con 8 cruces jugados
- **THEN** solo cambia ese cruce y el marcador, y los otros 7 se conservan

#### Scenario: Disco por disco
- **WHEN** dos artistas se enfrentan con 6 discos cada uno y alguien elige 4 del primero
- **THEN** gana el primero, 4 a 2, y la partida se nombra «Disco por disco»

### Requirement: Duelo ya existente
Si ya hay un torneo de este formato con página entre los dos discos o artistas elegidos, y del mismo modo, el alta SHALL mostrar el más jugado con un enlace para jugarlo, en
cualquier orden de los lados, y SHALL permitir crear otro.

#### Scenario: Mismo par al revés
- **WHEN** existe Man's Best Friend contra Short n' Sweet y alguien elige Short n' Sweet contra Man's Best Friend
- **THEN** el alta ofrece jugar el que existe

#### Scenario: Otro modo del mismo par
- **WHEN** dos artistas ya se enfrentaron canción por canción y alguien arma el duelo disco por disco
- **THEN** el alta no ofrece el de canciones

### Requirement: Cifras aparte en Canción por canción
Estos torneos MUST NOT contar en «Los más coronados», «Lo que dicen los cuadros» ni «Lo coronaron», ni ocupar el lugar del cuadro destacado. SHALL aparecer en la
sección Torneos de la ficha de los dos discos o los dos artistas, con el marcador de la comunidad cuando exista.

#### Scenario: Ficha del disco
- **WHEN** la comunidad da 7 a 5 a Short n' Sweet
- **THEN** las fichas de los dos discos muestran el duelo con ese marcador

#### Scenario: Ficha del artista
- **WHEN** dos artistas se enfrentan disco por disco
- **THEN** el duelo sale en la ficha de los dos artistas y no en la de cada disco que compitió

### Requirement: Imagen de Canción por canción
La imagen para compartir SHALL mostrar los dos lados, el marcador y hasta 3 canciones o discos con los que ganó el lado elegido, solo con texto y color, sin carátulas ni fotos. MUST NOT ofrecerse video.

#### Scenario: Compartir una partida
- **WHEN** alguien comparte una partida que terminó 7 a 5
- **THEN** la imagen muestra los dos nombres, 7 y 5, y no incluye carátulas
