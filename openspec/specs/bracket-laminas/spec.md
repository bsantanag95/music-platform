# bracket-laminas Specification

## Purpose
Torneo personal de eliminación directa como Lámina de autor (4 a 64 artistas, discos o canciones): cómo se arma, se siembra, se juega elección a elección, se publica y se comparte como imagen solo texto. Origen: add-tournaments-phase1 (tramo B), ADR 0082.
## Requirements
### Requirement: El cuadro como Lámina de autor
Un cuadro personal SHALL ser una Lámina de autor (`user_list` con `kind = 'bracket'`) de 4, 8, 16, 32 o 64
participantes de un solo tipo: artistas, discos o canciones. SHALL tener título, dueño y audiencia como las demás
Láminas, nacer "Solo yo" (lo impone el servidor), aparecer en Mis juegos (`/me/games`) y quedar fuera de las superficies de listas
comunes. El tamaño SHALL guardarse en la Lámina con un `CHECK` en la base.

#### Scenario: Crear un cuadro de 16 artistas
- **WHEN** una persona crea un cuadro de 16 artistas
- **THEN** queda una Lámina de tipo cuadro, de 16, con audiencia "Solo yo"

#### Scenario: Tamaño inválido
- **WHEN** alguien intenta crear un cuadro de 12
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`

#### Scenario: No aparece entre las listas
- **WHEN** se abre `/lists`
- **THEN** ningún cuadro aparece entre las listas de la comunidad

### Requirement: Armar el cuadro
El cuadro SHALL poder armarse desde la discografía de un artista (discos de la sección principal, o sus canciones),
desde una lista o los favoritos del dueño, o agregando participantes a mano con el buscador de las Láminas. Un cuadro de
músicos SHALL armarse eligiendo entre las sugerencias de su instrumento, con el buscador, o con ambos. El tamaño MUST NOT pedirse: en
eliminación directa SHALL ser la menor potencia de 2 que contiene a los participantes (de 4 a 64) y los lugares que sobran SHALL ser pases
directos; en grupos + eliminación SHALL ser el mayor cuadro de grupos que cabe (8, 16, 32 o 64). Si hay más participantes que el tamaño,
SHALL tomarse los mejor valorados por el dueño (en un cuadro de músicos, los primeros elegidos). Un participante SHALL NOT repetirse. El
formulario SHALL mostrar cuántos van, el cuadro que saldría y sus pases directos (o, en grupos, cuántos quedan fuera), o cuántos faltan para
el mínimo, y SHALL NOT dejar elegir más de 64. Al elegir un artista, SHALL mostrar los discos o canciones que
entrarían, con los mejor valorados elegidos si hay más de 64, y SHALL permitir quitarlos y volver a ponerlos antes de crear.

#### Scenario: Discografía con 13 discos
- **WHEN** alguien arma un cuadro de eliminación directa desde una discografía de 13 discos
- **THEN** el cuadro queda de 16 con los 13 discos y 3 pases directos

#### Scenario: Menos de 4
- **WHEN** el origen trae 3 participantes
- **THEN** no se crea el cuadro y se explica que hacen falta al menos 4

#### Scenario: Faltan para el mínimo
- **WHEN** alguien lleva 2 elegidos a mano y agrega un tercero
- **THEN** el aviso pasa de «Faltan 2» a «Falta 1»

#### Scenario: Grupos con 19
- **WHEN** alguien elige grupos + eliminación con 19 participantes
- **THEN** el formulario avisa que entran 16 y quedan fuera 3, y el cuadro queda de 16

#### Scenario: Cuadro de guitarristas
- **WHEN** alguien elige «Músicos» y guitarra, agrega 6 sugerencias y 2 con el buscador, y lo crea
- **THEN** queda un cuadro privado de 8 guitarristas listo para jugar

#### Scenario: Quitar un disco antes de crear
- **WHEN** alguien elige la discografía de un artista con 9 discos y quita uno
- **THEN** el cuadro se crea con los otros 8

#### Scenario: Discografía que no llega
- **WHEN** no se pueden traer los discos del artista elegido
- **THEN** el formulario lo dice, permite reintentar y cambiar de artista o de fuente

### Requirement: Siembra
El orden de los participantes SHALL ser su siembra (1 = favorito), propuesta por la nota del dueño y modificable antes de jugar. En un cuadro de músicos,
la siembra propuesta SHALL ser el orden en que se eligieron y MUST NOT usar las notas de artista. Para modificarla, en la página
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

#### Scenario: Siembra de músicos
- **WHEN** el dueño valoró con 5 estrellas al último músico que agregó a un cuadro de 8
- **THEN** ese músico queda con la siembra 8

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

### Requirement: Resolver por mis notas y no conozco a ninguno
El juego SHALL ofrecer "Resolver por mis notas" (para el cruce o la ronda) y "No conozco a ninguno" (para un cruce).
Ambos SHALL elegir al participante con mayor nota del dueño y, sin notas o con empate, a la mejor siembra. Esas
elecciones SHALL guardarse como automáticas y no contar como voto para el resultado de la comunidad; si el dueño después
elige a mano el mismo cruce, SHALL contar. En un cuadro de músicos, "Resolver por mis notas" MUST NOT ofrecerse y "No conozco a
ninguno" SHALL elegir la mejor siembra, porque una nota de artista no mide cómo toca un instrumento.

#### Scenario: Resolver la ronda por notas
- **WHEN** el dueño elige "Resolver por mis notas" en octavos y valoró a todos los participantes
- **THEN** cada cruce lo gana el de mayor nota y ninguna de esas elecciones cuenta como voto

#### Scenario: No conozco a ninguno
- **WHEN** el dueño elige "No conozco a ninguno" en un cruce sin notas propias
- **THEN** gana la mejor siembra del cruce y la elección no cuenta como voto

#### Scenario: Elegir a mano después
- **WHEN** el dueño resolvió un cruce por notas y luego toca a uno de los dos
- **THEN** la elección pasa a contar como voto

#### Scenario: Cuadro de músicos
- **WHEN** el dueño juega un cuadro de guitarristas y valoró a uno de los dos artistas del cruce
- **THEN** no ve "Resolver por mis notas" y "No conozco a ninguno" elige la mejor siembra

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

### Requirement: Lámina del cuadro solo con texto
La imagen del cuadro SHALL ser tipográfica, sin carátulas ni fotos, en los formatos Publicación (1080×1350), Historia
(1080×1920) y Enlace (1200×630): título, campeón (o "en juego"), finalistas y las rondas resumidas, con la dirección
impresa. SHALL respetar la audiencia como las demás Láminas (imagen genérica si no se puede ver).

#### Scenario: Cuadro de 64
- **WHEN** se genera la Publicación de un cuadro de 64 completo
- **THEN** la imagen no contiene ninguna carátula ni foto y muestra campeón, finalistas y rondas resumidas

### Requirement: De un cuadro completo a una tier list

Al completar un cuadro, su editor SHALL ofrecer ordenar a los mismos participantes en una tier list. Aceptar MUST crear una tier list privada de ese
tipo con el título del cuadro y abrir su editor: de discos, de canciones o de artistas, y desde un cuadro de músicos, una tier list de músicos del mismo
instrumento. Cada participante MUST ir al nivel de la nota de su dueño y los que no tienen nota, a la bandeja; los músicos, que no se ubican por nota,
MUST ir todos a la bandeja. El resultado del cuadro MUST NOT decidir los niveles, y el cuadro MUST NOT cambiar. El ofrecimiento MUST NOT aparecer en
uno con más participantes de los que admite una tier list (50) ni antes de tener campeón.

#### Scenario: Cuadro de discos completo
- **WHEN** se elige al campeón de un cuadro de 8 discos, 6 de ellos valorados
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list privada con 6 ubicados y 2 en la bandeja

#### Scenario: Cuadro de artistas
- **WHEN** se completa un cuadro de 8 artistas, 3 de ellos valorados
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list de artistas privada con 3 ubicados y 5 en la bandeja

#### Scenario: Cuadro de músicos
- **WHEN** se completa un cuadro de 8 bateristas
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list de músicos de batería privada con los 8 en la bandeja

#### Scenario: Cuadro de 64
- **WHEN** se completa un cuadro de 64 canciones
- **THEN** no se ofrece la tier list

#### Scenario: Falla al crear
- **WHEN** la tier list no se puede crear
- **THEN** se avisa del error en el mismo lugar y el cuadro sigue completo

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
sobre un color cuando no hay imagen. Un artista sin foto libre SHALL mostrar la carátula que representa su retrato (la regla de `artist-header`: Principal y,
sin carátulas allí, Sencillos, En vivo, Recopilatorios u Otros; nunca Apariciones), como una carátula y no como una foto. Una foto SHALL mostrarse solo con autor y licencia, y sus créditos SHALL estar disponibles, con enlaces, en la misma
pantalla. La pantalla de juego, que no tiene pie, SHALL dar acceso a la atribución de datos y carátulas que el pie lleva. Una imagen retirada SHALL NOT
mostrarse.

#### Scenario: Duelo de artistas con foto
- **WHEN** se juega un cruce entre dos artistas con foto libre
- **THEN** cada mitad muestra su foto y en la pantalla se ven el autor y la licencia de ambas

#### Scenario: Artista sin foto libre
- **WHEN** uno de los dos no tiene foto con crédito completo pero algún disco propio tiene carátula
- **THEN** su mitad muestra esa carátula a su tamaño de miniatura, sin crédito de foto

#### Scenario: Artista sin foto ni carátulas
- **WHEN** uno de los dos no tiene foto con crédito completo ni ningún disco propio con carátula
- **THEN** su mitad muestra sus iniciales

#### Scenario: Duelo de discos
- **WHEN** se juega un cruce entre dos discos
- **THEN** cada carátula se ve a 250 px o menos y la atribución de las carátulas está disponible en la pantalla

### Requirement: Compartir y elegir quién ve el cuadro
La página del cuadro SHALL permitir elegir quién lo ve en todo momento, también sin terminar, y SHALL ofrecer compartir solo cuando está
completo. Cambiar la audiencia SHALL exigir guardarla de forma explícita, y compartir SHALL NOT cambiarla.

#### Scenario: Sin terminar y privado
- **WHEN** el dueño abre un cuadro privado a medias
- **THEN** ve «Quién lo ve» con «Solo yo» elegido y no ve opciones de compartir

#### Scenario: Abrirlo a medias
- **WHEN** el dueño de un cuadro privado a medias elige «Seguidores» y guarda
- **THEN** el cuadro queda visible para sus seguidores, aunque no esté terminado

#### Scenario: Publicar al terminar
- **WHEN** el dueño de un cuadro completo elige que lo vean todos y guarda
- **THEN** el cuadro queda público y puede abrir su página

#### Scenario: Volver a empezar un cuadro público
- **WHEN** el dueño vuelve a empezar un cuadro público
- **THEN** la página avisa que otros lo ven y permite dejarlo solo para él

### Requirement: Pases directos
En un cuadro de eliminación directa con menos participantes que lugares, cada lugar vacío SHALL ocupar la posición de la siembra que falta, de
modo que las mejores siembras pasen a la segunda ronda sin jugar. Un cruce con pase directo SHALL mostrarse como tal, MUST NOT poder elegirse ni
contar como elección, voto de la comunidad o cruce resuelto, y MUST NOT aparecer en el camino del campeón.

#### Scenario: 13 en un cuadro de 16
- **WHEN** se abre un cuadro de 16 con 13 participantes
- **THEN** las siembras 1, 2 y 3 aparecen en octavos con «Pase directo», ya están en cuartos, y el progreso dice «0 de 12 cruces»

#### Scenario: Sin elecciones todavía
- **WHEN** el dueño abre un cuadro con pases directos que no jugó
- **THEN** ve «Así quedará el cuadro» y «Empezar torneo», y el primer duelo que juega no es un pase directo

### Requirement: Editar participantes antes de jugar
En la página de un cuadro sin elecciones, cuyo torneo creó su dueño y nadie más jugó, «Editar participantes» SHALL permitir quitar, reemplazar
y agregar participantes (hasta 64, y no menos de 4) y guardar o descartar. El tamaño y los pases directos SHALL recalcularse al guardar. En
grupos SHALL permitir solo reemplazar. El servidor SHALL rechazar con `VALIDATION_ERROR` el cambio si el cuadro tiene elecciones, si otro
cuadro juega su torneo o si quedan menos de 4, y con `LAMINA_NOT_FOUND` si no es del dueño.

#### Scenario: Quitar uno de 16
- **WHEN** el dueño quita a un participante de un cuadro de 16 sin jugar y guarda
- **THEN** el cuadro queda de 16 con 15 participantes y un pase directo para la siembra 1

#### Scenario: Agregar hasta llenar
- **WHEN** el dueño de un cuadro de 16 con 13 agrega 3 y guarda
- **THEN** el cuadro queda sin pases directos

#### Scenario: Reemplazar en grupos
- **WHEN** el dueño de un cuadro de grupos sin jugar reemplaza a un participante
- **THEN** el nuevo ocupa su siembra y su grupo; quitar y agregar no se ofrecen

#### Scenario: Torneo que ya jugó otra persona
- **WHEN** alguien jugó «Arma la tuya» en el torneo de un cuadro
- **THEN** su dueño no ve «Editar participantes» y el servidor rechaza el cambio

