## MODIFIED Requirements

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
