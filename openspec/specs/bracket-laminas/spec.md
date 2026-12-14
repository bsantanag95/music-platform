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
desde una lista o los favoritos del dueño, o agregando participantes a mano con el buscador de las Láminas. Si el
origen trae más participantes que el tamaño, SHALL tomarse los mejor valorados por el dueño; si trae menos, el tamaño
SHALL bajar a la mayor potencia de 2 que cabe (mínimo 4). Un participante SHALL NOT repetirse.

#### Scenario: Discografía con 13 discos
- **WHEN** alguien arma un cuadro desde una discografía de 13 discos
- **THEN** el cuadro queda de 8 con los 8 discos mejor valorados por esa persona

#### Scenario: Menos de 4
- **WHEN** el origen trae 3 participantes
- **THEN** no se crea el cuadro y se explica que hacen falta al menos 4

### Requirement: Siembra
El orden de los participantes SHALL ser su siembra (1 = favorito), propuesta por la nota del dueño y reordenable antes
de jugar. Los cruces de la primera ronda SHALL seguir la siembra estándar: 1 contra N, 2 contra N−1, colocados de
modo que las dos primeras siembras solo puedan cruzarse en la final y, en general, las 2^k primeras queden en ramas
distintas.

#### Scenario: Cuadro de 8
- **WHEN** se juega un cuadro de 8 sembrado
- **THEN** los cruces de octavos son 1–8, 4–5, 2–7 y 3–6, y 1 y 2 están en mitades distintas

#### Scenario: Reordenar después de jugar
- **WHEN** el dueño cambia la siembra de un cuadro con elecciones hechas
- **THEN** se le avisa que las elecciones se borran y, si confirma, el cuadro vuelve a la primera ronda

### Requirement: Jugar el cuadro
El dueño SHALL poder elegir el ganador de cada cruce, ronda por ronda, duelo por duelo (pila de duelos en el teléfono)
o una ronda entera a la vez (quiniela en escritorio). Cada elección SHALL guardarse al hacerla, para retomar después. El
servidor SHALL aceptar como ganador de un cruce solo a uno de los dos participantes que llegan a él. Cambiar una
elección SHALL borrar las elecciones posteriores que dependían de ella. Elegir SHALL NOT crear ni cambiar valoraciones
ni votar en duelos.

#### Scenario: Retomar
- **WHEN** el dueño elige 5 de los 8 cruces de octavos, cierra y vuelve
- **THEN** encuentra esas 5 elecciones y el cuadro sigue en el cruce 6

#### Scenario: Ganador ajeno al cruce
- **WHEN** llega una elección cuyo ganador no es ninguno de los dos del cruce
- **THEN** la respuesta es `400` con `VALIDATION_ERROR` y no se guarda

#### Scenario: Cambiar una elección temprana
- **WHEN** el dueño cambia el ganador de un cruce de octavos cuyo ganador ya había llegado a semifinal
- **THEN** se borran las elecciones de cuartos y semifinal que dependían de él

### Requirement: Resolver por mis notas y no conozco a ninguno
El juego SHALL ofrecer "Resolver por mis notas" (para el cruce o la ronda) y "No conozco a ninguno" (para un cruce).
Ambos SHALL elegir al participante con mayor nota del dueño y, sin notas o con empate, a la mejor siembra. Esas
elecciones SHALL guardarse como automáticas y no contar como voto para el resultado de la comunidad; si el dueño después
elige a mano el mismo cruce, SHALL contar.

#### Scenario: Resolver la ronda por notas
- **WHEN** el dueño elige "Resolver por mis notas" en octavos y valoró a todos los participantes
- **THEN** cada cruce lo gana el de mayor nota y ninguna de esas elecciones cuenta como voto

#### Scenario: No conozco a ninguno
- **WHEN** el dueño elige "No conozco a ninguno" en un cruce sin notas propias
- **THEN** gana la mejor siembra del cruce y la elección no cuenta como voto

#### Scenario: Elegir a mano después
- **WHEN** el dueño resolvió un cruce por notas y luego toca a uno de los dos
- **THEN** la elección pasa a contar como voto

### Requirement: Página pública del cuadro y campeón
Un cuadro SHALL verse en la página pública de las Láminas del dueño según su audiencia, con las rondas como planilla
(ganadores resaltados, eliminados atenuados) y, si está completo, su campeón. Un cuadro incompleto SHALL mostrarse
hasta donde llegó. A quien no es su dueño, la página SHALL ofrecer "Arma la tuya" en el mismo torneo, y SHALL enlazar a
la página del torneo cuando existe.

#### Scenario: Cuadro completo y público
- **WHEN** alguien abre la página de un cuadro público completo
- **THEN** ve las rondas como planilla, el campeón destacado, "Arma la tuya" y "Ver el torneo"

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

Al completar un cuadro de discos o de canciones, su editor SHALL ofrecer ordenar a los mismos participantes en una tier list. Aceptar MUST crear una
tier list privada de ese tipo con el título del cuadro y abrir su editor; cada participante MUST ir al nivel de la nota de su dueño y los que no tienen
nota, a la bandeja. El resultado del cuadro MUST NOT decidir los niveles, y el cuadro MUST NOT cambiar. El ofrecimiento MUST NOT aparecer en un cuadro
de artistas, en uno con más participantes de los que admite una tier list (50) ni antes de tener campeón.

#### Scenario: Cuadro de discos completo
- **WHEN** se elige al campeón de un cuadro de 8 discos, 6 de ellos valorados
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list privada con 6 ubicados y 2 en la bandeja

#### Scenario: Cuadro de artistas
- **WHEN** se completa un cuadro de artistas
- **THEN** no se ofrece la tier list

#### Scenario: Cuadro de 64
- **WHEN** se completa un cuadro de 64 canciones
- **THEN** no se ofrece la tier list

#### Scenario: Falla al crear
- **WHEN** la tier list no se puede crear
- **THEN** se avisa del error en el mismo lugar y el cuadro sigue completo

