# versus-duels Specification

## Purpose
Duelo «Canción por canción» entre dos discos: cómo se eligen las canciones y se arman los cruces, cómo se juega y se resuelve un empate, qué resultado da la comunidad y dónde aparece. Es un formato más del cuadro (ADR 0099) y no suma en los rankings de los cuadros.
## Requirements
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

### Requirement: Canciones que compiten
Al crear, el sistema SHALL listar las canciones de la edición representativa de cada disco y dejar elegir cuáles compiten. SHALL proponer fuera las que su
título indique como interludio, intro, outro o skit y las de menos de 90 segundos, con el motivo a la vista, y MUST permitir incluirlas. Una canción presente
en los dos discos MUST quedar fuera de ambos y decirse. Con menos de 3 canciones en un lado MUST NOT poder crearse.

#### Scenario: Recuperar una pista corta
- **WHEN** «Solo (Reprise)», de 78 segundos, aparece fuera por ser muy corta y quien crea la marca
- **THEN** compite, y el máximo de cruces se recalcula

#### Scenario: Disco sin pistas guardadas
- **WHEN** se elige un disco cuyas canciones no están en el catálogo todavía
- **THEN** se traen en ese momento, y si falla se dice y se puede reintentar

### Requirement: Armar los cruces
Quien crea SHALL elegir cuántos cruces hay, hasta las canciones del lado más corto y nunca más de 20, y cómo se arman: por orden del disco (inicial), por
fuerza o al azar. La fuerza SHALL usar su nota, luego la nota media de la casa y luego el orden del disco. SHALL poder intercambiar dos canciones del mismo
lado, también con una sin cruce, con puntero, toque o teclado. Los cruces SHALL verse antes de crear.

#### Scenario: Discos de distinto largo
- **WHEN** compiten 12 canciones de un disco y 14 del otro
- **THEN** el máximo es 12 y las 2 que sobran se ven como «Sin cruce»

#### Scenario: Intercambio a mano
- **WHEN** quien crea toca dos canciones del mismo lado
- **THEN** cambian de cruce entre sí y el resto no se mueve

#### Scenario: Canción de otro disco
- **WHEN** la API recibe un cruce con una canción que no es del disco de su lado
- **THEN** responde `VALIDATION_ERROR` y no crea nada

### Requirement: Duelo ya existente
Si ya hay un torneo de este formato con página entre los dos discos o artistas elegidos, y del mismo modo, el alta SHALL mostrar el más jugado con un enlace para jugarlo, en
cualquier orden de los lados, y SHALL permitir crear otro.

#### Scenario: Mismo par al revés
- **WHEN** existe Man's Best Friend contra Short n' Sweet y alguien elige Short n' Sweet contra Man's Best Friend
- **THEN** el alta ofrece jugar el que existe

#### Scenario: Otro modo del mismo par
- **WHEN** dos artistas ya se enfrentaron canción por canción y alguien arma el duelo disco por disco
- **THEN** el alta no ofrece el de canciones

### Requirement: Empezar desde la ficha de un disco
Al elegir otro disco en «Enfrentar con…», el sistema SHALL preguntar si se vota el disco entero o canción por canción. El disco entero SHALL seguir llevando al
enfrentamiento directo del par; canción por canción, al alta con los dos discos elegidos.

#### Scenario: Canción por canción
- **WHEN** en la ficha de Man's Best Friend se elige Short n' Sweet y «Canción por canción»
- **THEN** se abre `/versus/new` con los dos discos puestos

### Requirement: Jugar canción por canción
La partida SHALL mostrar un cruce a la vez en dos campos con el color de la carátula de cada disco, su nombre, su carátula, la canción y el marcador en números.
El campo de quien va ganando SHALL ocupar más espacio, sin que el otro deje de poder leerse. SHALL jugarse con puntero, toque o flechas, y volver al cruce
anterior. Cada voto MUST anunciar el marcador a lectores de pantalla, y con movimiento reducido MUST NOT animarse. Los lados MUST NOT distinguirse solo por color.

#### Scenario: Gana un cruce
- **WHEN** alguien elige la canción de la izquierda
- **THEN** el marcador de la izquierda suma uno, su campo crece y aparece el cruce siguiente

#### Scenario: Colores parecidos
- **WHEN** las dos carátulas tienen casi el mismo color
- **THEN** un lado usa un color de reserva y el texto de ambos conserva contraste suficiente

#### Scenario: Ventaja irremontable
- **WHEN** un disco lleva 7 puntos en un duelo de 12 y quedan 3 cruces con el otro en 2
- **THEN** la pantalla dice que ya ganó y cuántos cruces quedan, y se pueden jugar

### Requirement: Saltar un cruce
«No conozco alguna» SHALL pasar al cruce siguiente sin dar puntos a nadie. MUST NOT contar como voto de la comunidad, y el resultado SHALL mostrar ese cruce
como saltado. Votarlo después SHALL contar.

#### Scenario: Cruce saltado
- **WHEN** alguien salta 2 de 12 cruces
- **THEN** su marcador suma 10 y la comunidad recibe 10 votos suyos

### Requirement: Empate
Con todos los cruces resueltos y el marcador igualado, el sistema SHALL preguntar con qué disco se queda la persona. La respuesta SHALL terminar la partida, el
marcador SHALL seguir mostrándose como empate y la respuesta MUST NOT contar como voto de la comunidad. Si un cambio posterior rompe el empate, la respuesta SHALL borrarse.

#### Scenario: Seis a seis
- **WHEN** la partida termina 6 a 6 y la persona elige Short n' Sweet
- **THEN** el resultado dice «6 a 6» y que se quedó con Short n' Sweet

#### Scenario: Deja de haber empate
- **WHEN** después cambia un cruce y queda 7 a 5
- **THEN** gana el disco con 7 y ya no se menciona el desempate

### Requirement: Resultado de la partida
Al terminar, la página SHALL mostrar el disco ganador, el marcador, todos los cruces con la canción elegida en cada uno y en cuántos coincidió con la mayoría
de la comunidad, si ya hay resultado de la comunidad.

#### Scenario: Ver los cruces
- **WHEN** alguien termina una partida de 12 cruces
- **THEN** ve las dos listas enfrentadas con la elegida marcada de forma que no dependa solo del color

### Requirement: Resultado de la comunidad canción por canción
Desde 3 jugadas, la página del torneo SHALL mostrar el marcador de la comunidad y el reparto de votos de cada cruce. Cada cruce SHALL ganarlo la canción con más
votos; con igualdad, ninguna. Gana el disco con más cruces; con empate, el que suma más votos; si también empatan, es empate. A quien no terminó su partida
SHALL ocultarse hasta que termine o pida verlo sin jugar.

#### Scenario: Pocas jugadas
- **WHEN** el torneo tiene 2 jugadas
- **THEN** la página dice que falta 1 para ver el resultado de la comunidad

#### Scenario: Empate en cruces
- **WHEN** cada disco gana 6 cruces y el primero suma 610 votos contra 580
- **THEN** gana el primero, y la página dice que lo decidió el total de votos

#### Scenario: Sin jugar
- **WHEN** alguien que no jugó abre la página
- **THEN** no ve el marcador hasta elegir «Ver el resultado sin jugar»

### Requirement: Jugar sin cuenta y Arma la tuya en Canción por canción
El formato SHALL poder jugarse sin cuenta, con lo jugado guardado solo en el navegador, incluida la respuesta del empate, y conservarse al entrar. «Arma la tuya» SHALL
crear una partida con los mismos discos y cruces.

#### Scenario: Entrar después de jugar
- **WHEN** alguien termina una partida sin cuenta, 6 a 6 con desempate, y entra
- **THEN** su partida queda guardada con los 12 cruces y el desempate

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

### Requirement: Elegir cómo se juega
El alta de «Canción por canción» SHALL dejar elegir entre jugarlo a tu ritmo y en vivo, sin perder lo ya elegido al cambiar. En vivo SHALL pedir cuánto dura y
cuándo empieza, y SHALL avisar que es público y no se edita. A quien no puede crear torneos en vivo SHALL decirle por qué.

#### Scenario: En vivo
- **WHEN** alguien arma 12 cruces, elige «En vivo», 1 día y empezar ahora, y publica
- **THEN** llega a la página del duelo en vivo, abierto por un día

#### Scenario: Cambiar de idea
- **WHEN** alguien con los cruces armados pasa de «A tu ritmo» a «En vivo»
- **THEN** los cruces siguen como estaban

#### Scenario: Cuenta sin permiso
- **WHEN** una cuenta de 5 días abre el alta
- **THEN** «En vivo» no se puede elegir y se dice que hacen falta 30 días

