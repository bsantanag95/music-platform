## MODIFIED Requirements

### Requirement: Siembra
El orden de los participantes SHALL ser su siembra (1 = favorito), propuesta por la nota del dueño y modificable antes de jugar: en la página
del cuadro, «Cambiar la siembra» SHALL permitir intercambiar de lugar a dos participantes y ver el efecto en los cruces, y guardar o descartar
los cambios. Con elecciones hechas SHALL NOT ofrecerse hasta volver a empezar. Los cruces de la primera ronda SHALL seguir la siembra estándar: 1
contra N, 2 contra N−1, colocados de modo que las dos primeras siembras solo puedan cruzarse en la final y, en general, las 2^k primeras queden en
ramas distintas. Si el servidor recibe una siembra distinta para un cuadro con elecciones, SHALL borrarlas.

#### Scenario: Cuadro de 8
- **WHEN** se juega un cuadro de 8 sembrado
- **THEN** los cruces de cuartos son 1–8, 4–5, 2–7 y 3–6, y 1 y 2 están en mitades distintas

#### Scenario: Intercambiar dos participantes
- **WHEN** el dueño de un cuadro sin jugar toca «Cambiar la siembra», elige al 1 y al 8 y guarda
- **THEN** cada uno ocupa el lugar del otro en el cuadro y la siembra queda guardada

#### Scenario: Descartar los cambios
- **WHEN** el dueño intercambia a dos participantes y cancela
- **THEN** el cuadro vuelve a mostrar la siembra guardada

#### Scenario: Reordenar después de jugar
- **WHEN** el cuadro tiene elecciones hechas
- **THEN** no se ofrece cambiar la siembra; tras «Volver a empezar», con su aviso, sí

### Requirement: Jugar el cuadro
El dueño SHALL jugar en una pantalla propia, separada de la página del cuadro: sin la navegación ni el pie del sitio, sin opciones de siembra,
publicación ni borrado. SHALL mostrar un duelo a la vez, en cualquier ancho, con la ronda y cuántos cruces van, y avanzar solo al siguiente cruce al
elegir. Al completarse una ronda SHALL mostrar quiénes pasan antes de seguir. SHALL poder elegirse con el teclado, volver al cruce anterior sin borrar
elecciones, y salir en cualquier momento, también con «Atrás» del navegador. Al salir SHALL verse la página del cuadro al día. Cada elección SHALL
guardarse al hacerla, para retomar después; si no se puede guardar, SHALL avisarse y seguir en el mismo cruce. El servidor SHALL aceptar como ganador de
un cruce solo a uno de los dos participantes que llegan a él. Cambiar una elección SHALL borrar las elecciones posteriores que dependían de ella, con
aviso previo. Elegir SHALL NOT crear ni cambiar valoraciones ni votar en duelos.

#### Scenario: Empezar el torneo
- **WHEN** el dueño toca «Empezar torneo»
- **THEN** ve solo el primer duelo a pantalla completa, sin la cabecera del sitio ni las opciones de publicar

#### Scenario: Retomar
- **WHEN** el dueño elige 5 de los 8 cruces de octavos, sale y vuelve otro día
- **THEN** la página dice que van 5 de 15 cruces y «Continuar torneo» abre el cruce 6

#### Scenario: Pasar de ronda
- **WHEN** se elige el último cruce de octavos
- **THEN** se ven los 8 que pasan y un botón para jugar los cuartos

#### Scenario: Cruce anterior
- **WHEN** el dueño vuelve al cruce anterior y toca al mismo ganador
- **THEN** ninguna elección se borra y el juego vuelve al siguiente cruce sin resolver

#### Scenario: Salir con «Atrás»
- **WHEN** el dueño entra al juego desde la página, elige dos cruces y usa «Atrás» del navegador
- **THEN** vuelve a la página del cuadro, que muestra esas dos elecciones

#### Scenario: Falla al guardar
- **WHEN** una elección no se puede guardar
- **THEN** se avisa y el mismo duelo sigue en pantalla sin ganador elegido

#### Scenario: Ganador ajeno al cruce
- **WHEN** llega una elección cuyo ganador no es ninguno de los dos del cruce
- **THEN** la respuesta es `400` con `VALIDATION_ERROR` y no se guarda

#### Scenario: Cambiar una elección temprana
- **WHEN** el dueño cambia el ganador de un cruce de octavos cuyo ganador ya había llegado a semifinal
- **THEN** se le avisa cuántas se borran y, si confirma, se borran las elecciones de cuartos y semifinal que dependían de él

### Requirement: Página pública del cuadro y campeón
Un cuadro SHALL verse en la página pública de las Láminas del dueño según su audiencia, con el mismo cuadro que ve su dueño (ganadores
resaltados, eliminados atenuados) y, si está completo, su campeón. Un cuadro incompleto SHALL mostrarse hasta donde llegó. SHALL ser solo de
lectura. A quien no es su dueño, la página SHALL ofrecer "Arma la tuya" en el mismo torneo, y SHALL enlazar a la página del torneo cuando existe.

#### Scenario: Cuadro completo y público
- **WHEN** alguien abre la página de un cuadro público completo
- **THEN** ve «Así terminó el cuadro», el campeón destacado, "Arma la tuya" y "Ver el torneo"

#### Scenario: Cuadro a medias
- **WHEN** alguien abre la página de un cuadro público sin terminar
- **THEN** ve «Así va el cuadro» con los cruces resueltos y los demás por definir

#### Scenario: Cuadro privado
- **WHEN** un visitante abre un cuadro "Solo yo" de otra persona
- **THEN** no lo ve, igual que cualquier Lámina privada

## ADDED Requirements

### Requirement: Momentos de la página del cuadro
La página del cuadro de su dueño SHALL mostrar el cuadro entero y una acción principal según lo jugado, sin pestañas. Sin elecciones: «Así quedará el
cuadro» y «Empezar torneo». Con elecciones y sin campeón: «Así va el cuadro», cuántos cruces van del total y «Continuar torneo». Con campeón: el
campeón en primer lugar, a quién le ganó en cada ronda, y «Así terminó el cuadro» con su camino marcado. Crear un cuadro o jugar «Arma la tuya» SHALL llevar
a esta página y no directo a jugar. Con elecciones SHALL ofrecer «Volver a empezar», y siempre eliminar el cuadro, ambas con confirmación.

#### Scenario: Recién creado
- **WHEN** alguien arma un cuadro de 16
- **THEN** ve «Así quedará el cuadro» con los 8 cruces de octavos, el resto por definir, y «Empezar torneo»

#### Scenario: Terminado
- **WHEN** el dueño elige al ganador de la final
- **THEN** sale de la pantalla de juego y ve a su campeón, los rivales que venció y «Así terminó el cuadro»

#### Scenario: Cuadro de 16 sin cortes
- **WHEN** se abre un cuadro de 16 en un teléfono de 390 px o en un escritorio de 1440 px
- **THEN** la página no se desplaza en horizontal y los cruces de la ronda visible se ven enteros

### Requirement: El cuadro como vista secundaria del juego
La pantalla de juego SHALL tener un interruptor entre el duelo y el cuadro. En el cuadro, el dueño SHALL poder elegir al ganador de cualquier cruce que
tenga a sus dos participantes, en cualquier orden, cambiar los ya resueltos, y resolver por sus notas lo que falta de la ronda en curso. Un cuadro
completo SHALL ofrecer «Cambiar un resultado», que abre esa vista.

#### Scenario: Resolver fuera de orden
- **WHEN** el dueño pasa al cuadro y elige el último cruce de octavos con los demás sin resolver
- **THEN** ese ganador aparece en cuartos y, al volver al duelo, el juego sigue en el primer cruce sin resolver

#### Scenario: Cruce por definir
- **WHEN** un cruce todavía no tiene a sus dos participantes
- **THEN** no se puede elegir a nadie en él

#### Scenario: Cambiar un resultado al final
- **WHEN** el dueño de un cuadro completo cambia un resultado que borra la final
- **THEN** el cuadro vuelve a estar a medias y puede continuarlo

### Requirement: Imágenes de los participantes y sus créditos
El juego y el cuadro SHALL mostrar la foto libre de cada artista o la carátula de cada disco o canción, nunca a más de 250 px, y las iniciales
sobre un color cuando no hay imagen. Una foto SHALL mostrarse solo con autor y licencia, y sus créditos SHALL estar disponibles, con enlaces, en la misma
pantalla. La pantalla de juego, que no tiene pie, SHALL dar acceso a la atribución de datos y carátulas que el pie lleva. Una imagen retirada SHALL NOT
mostrarse.

#### Scenario: Duelo de artistas con foto
- **WHEN** se juega un cruce entre dos artistas con foto libre
- **THEN** cada mitad muestra su foto y en la pantalla se ven el autor y la licencia de ambas

#### Scenario: Artista sin foto libre
- **WHEN** uno de los dos no tiene foto con crédito completo
- **THEN** su mitad muestra sus iniciales

#### Scenario: Duelo de discos
- **WHEN** se juega un cruce entre dos discos
- **THEN** cada carátula se ve a 250 px o menos y la atribución de las carátulas está disponible en la pantalla

### Requirement: Compartir y elegir quién ve el cuadro
La página del cuadro SHALL ofrecer compartir y elegir quién lo ve solo cuando está completo. Cambiar la audiencia SHALL exigir guardarla de forma explícita,
y compartir SHALL NOT cambiarla. Si un cuadro sin terminar ya es visible para otros, la página SHALL decirlo y permitir cambiar quién lo ve.

#### Scenario: Sin terminar y privado
- **WHEN** el dueño abre un cuadro privado a medias
- **THEN** no ve opciones de publicar ni de compartir

#### Scenario: Publicar al terminar
- **WHEN** el dueño de un cuadro completo elige que lo vean todos y guarda
- **THEN** el cuadro queda público y puede abrir su página

#### Scenario: Volver a empezar un cuadro público
- **WHEN** el dueño vuelve a empezar un cuadro público
- **THEN** la página avisa que otros lo ven y permite dejarlo solo para él
