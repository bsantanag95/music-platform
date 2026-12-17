## MODIFIED Requirements

### Requirement: Armar el cuadro
El cuadro SHALL poder armarse desde la discografía de un artista (discos de la sección principal, o sus canciones),
desde una lista o los favoritos del dueño, o agregando participantes a mano con el buscador de las Láminas. Un cuadro de
músicos SHALL armarse eligiendo entre las sugerencias de su instrumento, con el buscador, o con ambos. Si el
origen trae más participantes que el tamaño, SHALL tomarse los mejor valorados por el dueño
(en un cuadro de músicos, los primeros elegidos); si trae menos, el tamaño
SHALL bajar a la mayor potencia de 2 que cabe (mínimo 4). Un participante SHALL NOT repetirse.

#### Scenario: Discografía con 13 discos
- **WHEN** alguien arma un cuadro desde una discografía de 13 discos
- **THEN** el cuadro queda de 8 con los 8 discos mejor valorados por esa persona

#### Scenario: Menos de 4
- **WHEN** el origen trae 3 participantes
- **THEN** no se crea el cuadro y se explica que hacen falta al menos 4

#### Scenario: Cuadro de guitarristas
- **WHEN** alguien elige «Músicos», guitarra y tamaño 8, agrega 6 sugerencias y 2 con el buscador, y lo crea
- **THEN** queda un cuadro privado de 8 guitarristas listo para jugar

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
