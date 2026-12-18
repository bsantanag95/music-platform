## MODIFIED Requirements

### Requirement: Armar el cuadro
El cuadro SHALL poder armarse desde la discografía de un artista (discos de la sección principal, o sus canciones),
desde una lista o los favoritos del dueño, o agregando participantes a mano con el buscador de las Láminas. Un cuadro de
músicos SHALL armarse eligiendo entre las sugerencias de su instrumento, con el buscador, o con ambos. El tamaño MUST NOT pedirse: en
eliminación directa SHALL ser la menor potencia de 2 que contiene a los participantes (de 4 a 64) y los lugares que sobran SHALL ser pases
directos; en grupos + eliminación SHALL ser el mayor cuadro de grupos que cabe (8, 16, 32 o 64). Si hay más participantes que el tamaño,
SHALL tomarse los mejor valorados por el dueño (en un cuadro de músicos, los primeros elegidos). Un participante SHALL NOT repetirse. El
formulario SHALL mostrar cuántos van, el cuadro que saldría y sus pases directos (o, en grupos, cuántos quedan fuera), o cuántos faltan para
el mínimo, y SHALL NOT dejar elegir más de 64.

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

## ADDED Requirements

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
