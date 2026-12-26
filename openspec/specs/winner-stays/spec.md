# winner-stays Specification

## Purpose
Define el formato de torneo «El que gana sigue»: quien gana un duelo se queda y el siguiente participante lo reta, hasta que no queda nadie.
Cubre la creación y el orden de entrada, las reglas de la cadena, la pantalla de juego con su torre, el final con campeón y mejor racha, el
resultado de la comunidad, el juego sin cuenta y la imagen para compartir.
## Requirements
### Requirement: Formato El que gana sigue
El sistema SHALL ofrecer el formato «El que gana sigue» para artistas, discos o canciones, con entre 4 y 64 participantes distintos, sin exigir
un número concreto. El primer duelo SHALL enfrentar a los dos primeros del orden; cada duelo siguiente, al ganador del anterior con el siguiente
del orden. Quien pierde SHALL NOT volver. Con N participantes SHALL haber N − 1 duelos, y el ganador del último SHALL ser el campeón.

#### Scenario: Trece participantes
- **WHEN** alguien crea uno con 13 discos
- **THEN** tiene 12 duelos y ningún pase directo

#### Scenario: El que pierde se va
- **WHEN** en el primer duelo gana Dua Lipa contra Olivia Rodrigo y la siguiente es Beyoncé
- **THEN** el segundo duelo es Dua Lipa contra Beyoncé y Olivia Rodrigo no vuelve a aparecer

#### Scenario: Muy pocos o demasiados
- **WHEN** se intenta crear con 3 o con 65 participantes
- **THEN** no se crea y se dice cuántos faltan o cuál es el tope

### Requirement: Alta de El que gana sigue
El sistema SHALL ofrecer el alta en `/<locale>/winner-stays/new`, con sesión, con el mismo esquema que las demás altas: qué se enfrenta, quiénes,
el orden de entrada y la vista previa. La vista previa SHALL decir cuántos duelos tendrá. SHALL nacer privado y con un torneo propio. Sin
sesión SHALL llevar a entrar.

#### Scenario: Crear y jugar
- **WHEN** alguien con sesión elige 12 artistas y crea
- **THEN** se guarda en privado y puede empezar el primero de 11 duelos

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/winner-stays/new`
- **THEN** es redirigido al inicio de sesión

### Requirement: Orden de entrada
Quien crea SHALL elegir entre orden al azar, que es el predeterminado, los fuertes al final o a mano. Al azar SHALL sortearse al crear, y ninguna
pantalla SHALL mostrarlo antes de jugar, tampoco a quien lo creó. Los fuertes al final SHALL ordenar de menor a mayor nota de quien crea, con
quienes no tienen nota primero. A mano SHALL poder moverse con puntero y con teclado. El orden SHALL ser el mismo para todos los que jueguen
el torneo y SHALL NOT cambiarse en una sola partida. El formulario SHALL explicar que quien entra al final necesita ganar menos duelos.

#### Scenario: Al azar es sorpresa
- **WHEN** alguien elige al azar
- **THEN** la vista previa muestra lugares tapados y, después de crear, la página dice quiénes participan sin decir en qué orden

#### Scenario: Los fuertes al final
- **WHEN** quien crea puso 5 estrellas a A, 3 a B y ninguna nota a C y D
- **THEN** entran C, D, B y A

#### Scenario: Mismo orden para todos
- **WHEN** otra persona usa «Arma la tuya» en ese torneo
- **THEN** sus participantes entran en el mismo orden

#### Scenario: Cambiar participantes antes de jugar
- **WHEN** quien creó un torneo al azar que nadie jugó reemplaza a un participante
- **THEN** el orden se vuelve a sortear

### Requirement: Jugar El que gana sigue
El juego SHALL ocupar la pantalla completa y mostrar un duelo a la vez, con la foto o carátula de cada lado. El ganador SHALL conservar su lado y
el participante nuevo SHALL entrar por el otro. SHALL decir qué duelo es y cuántos hay, quién viene ganando y su racha, y cuántos faltan por entrar.
SHALL NOT mostrar quién es el siguiente. Cada elección SHALL guardarse sola y la partida SHALL poder retomarse. SHALL poder jugarse con teclado.

#### Scenario: Se queda en su lado
- **WHEN** gana quien está a la derecha
- **THEN** sigue a la derecha en el duelo siguiente y el rival nuevo aparece a la izquierda

#### Scenario: Retomar
- **WHEN** alguien sale en el duelo 5 de 11 y vuelve
- **THEN** sigue en el duelo 5 con la misma racha

#### Scenario: Movimiento reducido
- **WHEN** la persona pidió reducir el movimiento
- **THEN** el rival nuevo aparece sin animación

### Requirement: Torre de participantes
Junto al duelo SHALL verse la torre: quién viene ganando, quién lo reta, quiénes cayeron y cuántos faltan, tapados. Con 14 participantes o menos
SHALL tener un lugar por participante. Con más, SHALL resumirse en cuántos faltan, el duelo actual, los últimos que cayeron y un acceso a la lista
completa de los que cayeron. En pantallas angostas SHALL ser una línea con los últimos que cayeron y cuántos faltan, que abre esa lista. La torre SHALL NOT tapar ni
desbordar el duelo con ningún número de participantes.

#### Scenario: Pocos participantes
- **WHEN** se juega con 12 en escritorio
- **THEN** se ven 12 lugares: los que cayeron, los dos del duelo y los que faltan tapados

#### Scenario: Muchos participantes
- **WHEN** se juega con 32 y van 12 duelos resueltos
- **THEN** la torre dice «18 por entrar» y «Cayeron 12», muestra a los últimos y permite ver a todos

#### Scenario: Teléfono
- **WHEN** se juega con 64 en una pantalla de 390 px
- **THEN** la torre es una sola línea y la página no se desplaza a lo ancho

### Requirement: Racha
La racha SHALL ser el número de duelos seguidos que un participante ganó por elección hecha a mano. La mejor racha de una partida SHALL ser la más
larga y, con empate, la que ocurrió antes.

#### Scenario: Racha en curso
- **WHEN** Dua Lipa gana tres duelos seguidos elegidos a mano
- **THEN** se lee «3 seguidos» junto a su nombre

#### Scenario: La mejor racha no es del campeón
- **WHEN** Björk ganó 6 seguidos, cayó, y el campeón ganó los últimos 2
- **THEN** el final nombra al campeón y dice que la mejor racha fue de Björk, con 6

### Requirement: No conozco al que entra
Desde el segundo duelo SHALL ofrecerse «No conozco a» con el nombre de quien entra: SHALL seguir quien venía ganando, sin contar como voto ni sumar
a su racha. En el primer duelo SHALL ofrecerse «No conozco a ninguno», que SHALL resolverse por la mejor nota propia y, sin notas, por quien
entra antes, también sin contar como voto.

#### Scenario: Desconocido
- **WHEN** Lorde lleva 2 seguidos y la persona elige «No conozco a Mitski»
- **THEN** sigue Lorde con 2 seguidos y el torneo no suma un voto de Lorde contra Mitski

### Requirement: Volver a un duelo anterior
«Duelo anterior» SHALL mostrar el duelo previo con su ganador sin borrar nada. Elegir al otro SHALL borrar todos los duelos posteriores, y antes
SHALL avisar cuántos son y pedir confirmación.

#### Scenario: Mirar sin cambiar
- **WHEN** alguien vuelve al duelo 4 y deja al mismo ganador
- **THEN** sigue en el duelo donde estaba, sin perder nada

#### Scenario: Cambiar uno viejo
- **WHEN** en el duelo 9 vuelve al 4 y elige al otro
- **THEN** se avisa que se borran 4 resultados y, al confirmar, sigue en el duelo 5 con el nuevo ganador

### Requirement: Final de la partida
Al decidir el último duelo SHALL mostrarse al campeón, cuántos duelos seguidos ganó, la mejor racha si es de otro, y la cadena completa: quién
fue ganando y a quiénes venció cada uno. SHALL ofrecer compartir, elegir quién la ve y volver a empezar, con las reglas del cuadro.

#### Scenario: Cadena
- **WHEN** termina una partida de 12 en la que ganaron seis participantes distintos
- **THEN** la cadena los muestra en orden, cada uno con los que venció

#### Scenario: Campeón de último momento
- **WHEN** gana quien entró en el último duelo
- **THEN** se dice que entró al final y ganó el último duelo

### Requirement: Jugar un torneo El que gana sigue
La página del torneo SHALL permitir jugarlo con el mismo orden, con «Arma la tuya» y sin cuenta, con las mismas reglas que un cuadro para guardar la
partida al entrar. SHALL listar a los participantes por nombre, sin decir el orden.

#### Scenario: Sin cuenta
- **WHEN** alguien sin sesión juega la partida completa y después crea su cuenta
- **THEN** la partida se guarda y suma al torneo

#### Scenario: Sin adelantar el orden
- **WHEN** alguien abre la página de un torneo que no jugó
- **THEN** ve quiénes participan en orden alfabético

### Requirement: Resultado de la comunidad de El que gana sigue
Desde 3 jugadas, la página del torneo SHALL mostrar con quién terminaron las partidas, con el número de cada campeón sobre el total de
terminadas, y las rachas más largas por participante. Antes SHALL decir cuántas faltan. Una partida SHALL contar como terminada si tiene campeón
y este ganó al menos un duelo a mano. SHALL contar las partidas de cualquier audiencia, sin nombrar ni enlazar a quienes jugaron. SHALL NOT
mostrar un cuadro de la comunidad.

#### Scenario: Con quién termina la gente
- **WHEN** 24 partidas terminaron y 9 coronaron a Kendrick Lamar
- **THEN** la página dice «9 de 24» junto a su nombre, antes que quienes tienen menos

#### Scenario: Racha más larga
- **WHEN** Beyoncé ganó 8 seguidos en una partida privada
- **THEN** la página dice que su racha más larga es 8, sin decir de quién es la partida

#### Scenario: Pocas jugadas
- **WHEN** el torneo tiene 2 jugadas
- **THEN** la página dice que falta 1

### Requirement: Cifras aparte de las de los cuadros
Las partidas de este formato SHALL NOT sumar a «Los más coronados» ni a las cifras de cuadros terminados de una ficha. Un artista, disco o canción que
es el campeón más repetido de un torneo con página y al menos 3 jugadas SHALL verlo en su palmarés, con el nombre del formato.

#### Scenario: No infla el ranking
- **WHEN** un artista es campeón en 40 partidas de este formato y en ningún cuadro
- **THEN** no aparece en «Los más coronados»

#### Scenario: Palmarés
- **WHEN** Kendrick Lamar es el campeón más repetido de un torneo público con 24 jugadas
- **THEN** su página lo muestra como campeón de ese torneo, de «El que gana sigue»

### Requirement: Imagen de una partida
Una partida terminada SHALL tener imagen en Publicación, Historia y Enlace con el campeón, su foto o carátula con su crédito, y la mejor racha.
SHALL usar como máximo una imagen de participante y seguir las reglas de audiencia del cuadro. Sin foto ni carátula SHALL usar las iniciales.

#### Scenario: Partida privada
- **WHEN** alguien pide la imagen de una partida «Solo yo» sin ser su dueño
- **THEN** recibe la imagen genérica

#### Scenario: Crédito
- **WHEN** la imagen usa una foto de Commons
- **THEN** incluye su autor y su licencia

