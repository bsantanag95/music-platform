# tournament-page Specification

## Purpose
Página pública de un torneo: el cuadro de la comunidad con los votos y el criterio de cada cruce, las jugadas (o cuántas faltan), los cuadros públicos de quienes lo jugaron, «Arma la tuya» y Compartir.
## Requirements
### Requirement: Página del torneo
El torneo SHALL tener una página pública `/<locale>/tournaments/<id>` con el cuadro de la comunidad como planilla
(ganadores resaltados, votos por cruce, campeón), el número de jugadas, "Arma la tuya" (o "Tu cuadro" si ya lo jugó) y
los cuadros públicos de quienes lo jugaron. La página SHALL existir mientras al menos un cuadro del torneo sea público y
visible; si no, SHALL responder 404.

#### Scenario: Torneo con jugadas
- **WHEN** alguien abre la página de un torneo con 12 jugadas
- **THEN** ve el cuadro de la comunidad, "12 jugadas", cuántos votos respaldan cada cruce y "Arma la tuya"

#### Scenario: Ningún cuadro público
- **WHEN** todos los cuadros de un torneo son privados
- **THEN** la página responde 404

### Requirement: Título del torneo
El título del torneo SHALL ser el del cuadro original mientras sea público y visible; si no, SHALL mostrarse un título
generado por tipo y tamaño ("Torneo de 16 discos"), que en uno de músicos SHALL nombrar el instrumento ("Torneo de 16
guitarristas"). Esa descripción SHALL verse también junto a un título propio. El torneo no SHALL tener un texto propio que moderar: un título
ocultado por moderación deja de mostrarse junto con su cuadro.

#### Scenario: Cuadro original privado
- **WHEN** la creadora vuelve privado su cuadro y otra persona tiene uno público en el torneo
- **THEN** la página muestra "Torneo de 16 discos" en lugar del título de la creadora

#### Scenario: Título propio en un torneo de músicos
- **WHEN** alguien abre un torneo público de 16 guitarristas titulado "Los mejores de los 70"
- **THEN** lee ese título y "Torneo de 16 guitarristas"

### Requirement: Entradas al torneo
La página pública de cada cuadro SHALL enlazar a la página de su torneo cuando esta existe, y la página del torneo SHALL
listar los cuadros públicos y visibles de quienes lo jugaron con su campeón, sin mostrar los privados ni los de
seguidores a quien no puede verlos.

#### Scenario: Del cuadro al torneo
- **WHEN** alguien abre el cuadro público de Ana en un torneo con página
- **THEN** ve un enlace "Ver el torneo" que lleva a la página del torneo

### Requirement: Compartir el torneo
El torneo SHALL ser un objeto compartible (`tournament`) con imagen solo texto en Publicación, Historia y Enlace: título,
campeón de la comunidad (o "En juego" antes de 3 jugadas), número de jugadas y las rondas desde la final. SHALL usar la
imagen genérica si la página no existe.

#### Scenario: Imagen del torneo
- **WHEN** se genera la Publicación de un torneo con 20 jugadas
- **THEN** la imagen no contiene carátulas ni fotos y muestra el campeón de la comunidad y "20 jugadas"

### Requirement: Grupos en la página del torneo
La página de un torneo de grupos SHALL mostrar las tablas de grupos de la comunidad (cuando hay cuadro de la comunidad) antes de su
eliminación, y el formato junto al tamaño.

#### Scenario: Página de un torneo de grupos
- **WHEN** se abre la página de un torneo de grupos con 3 jugadas
- **THEN** se ven las tablas de la comunidad y después su eliminación

### Requirement: Una sola invitación a jugar
La página del torneo SHALL mostrar una única invitación a jugarlo, con un solo título y texto, con sesión o sin ella. Sin sesión SHALL ofrecer
crear una cuenta o entrar, conservando la intención de armar el cuadro.

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre la página de un torneo
- **THEN** «Juega este torneo» aparece una vez, con las opciones de crear cuenta y entrar

