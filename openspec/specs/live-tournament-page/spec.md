# live-tournament-page Specification

## Purpose
Página pública de un torneo en vivo: votar los cruces de la ronda abierta, seguir el cuadro y ver al campeón.
## Requirements
### Requirement: Página del torneo en vivo
`/live/<id>` SHALL mostrar título, cuenta regresiva de la ronda en curso, todos los cruces de esa ronda para votar en la misma página, el cuadro completo y,
terminado, el campeón. Cada lado de un cruce SHALL mostrar la foto o la portada del participante (la de un artista sin foto es la carátula que representa su retrato) o sus iniciales si no tiene ninguna, y tocarla SHALL votarlo. El
reparto de un cruce abierto SHALL verse solo tras votarlo, también en el cuadro; el lado votado SHALL distinguirse con texto además de color. «Escuchar» y
«Comentar» SHALL NOT votar.

#### Scenario: Votar sin salir
- **WHEN** alguien con sesión toca la foto de un lado de un cruce de la ronda abierta
- **THEN** su voto queda registrado y ve el reparto y «Tu voto» sin cambiar de página

#### Scenario: Cambiar el voto
- **WHEN** toca el otro lado del mismo cruce antes del cierre
- **THEN** su voto pasa a ese lado

#### Scenario: Torneo programado
- **WHEN** se abre un torneo que todavía no empieza
- **THEN** se ven los cruces de la primera ronda, con sus imágenes, sin poder votar y cuándo abren

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión toca un lado
- **THEN** bajo ese cruce se le invita a entrar para votarlo, y no se registra ningún voto

#### Scenario: Reparto sin votar
- **WHEN** alguien mira el cuadro sin haber votado un cruce abierto
- **THEN** ese cruce no muestra porcentajes

### Requirement: Refresco
Con una ronda abierta o por abrir, la página SHALL refrescarse sola cada 30 segundos mientras la pestaña esté visible y al llegar la hora de
cierre o de inicio. Un refresco SHALL NOT deshacer en pantalla un voto recién emitido. Al cambiar de ronda con la página abierta SHALL decir quiénes pasaron, sin
mover el desplazamiento.

#### Scenario: Cambio de ronda
- **WHEN** llega la hora de cierre con la página abierta
- **THEN** aparece la ronda siguiente sin recargar a mano, con un aviso de quiénes pasaron

### Requirement: Alta del torneo en vivo
`/live/new` SHALL permitir, con sesión y permiso, elegir tipo, participantes en orden de siembra, duración de las rondas e inicio. La vista previa SHALL mostrar las
rondas con la fecha u hora en que cierra cada una, en la zona horaria de la persona, y el estado SHALL decir cuántas rondas son y cuándo termina. Con una cantidad que no sea 4, 8, 16, 32
o 64 SHALL decir cuántos agregar o quitar. Un inicio pasado o a más de 14 días SHALL señalarse antes de enviar. Sin permiso SHALL explicar el motivo en lugar del formulario.

#### Scenario: Sin antigüedad
- **WHEN** una cuenta de 5 días abre `/live/new`
- **THEN** ve que hacen falta 30 días y no ve el formulario

#### Scenario: Calendario
- **WHEN** hay 8 participantes y rondas de 1 día
- **THEN** la vista muestra tres rondas con un cierre por día y el estado dice cuándo termina

#### Scenario: Cantidad que no arma un cuadro
- **WHEN** hay 6 participantes elegidos
- **THEN** el estado dice que hay que agregar 2 para llegar a 8 o quitar 2 para quedar en 4

### Requirement: Imagen del torneo en vivo
El torneo en vivo SHALL compartirse con la imagen del cuadro, solo con texto, en Publicación, Historia y Enlace.

#### Scenario: Compartir
- **WHEN** se comparte un torneo en vivo
- **THEN** la imagen muestra las rondas y el campeón o «en juego»

### Requirement: En vivo en Torneos
La portada de Torneos SHALL destacar un torneo en vivo visible que ya empezó y no terminó: el que termina antes. La vista `/live` SHALL usar la lista
de torneos con los que se votan ahora, y MUST permitir ver los que están por empezar y los terminados con el filtro de estado.

#### Scenario: Destacado
- **WHEN** hay un torneo en vivo en curso
- **THEN** aparece arriba en la portada de Torneos con su ronda, los cruces abiertos y cuándo cierra

#### Scenario: Por empezar
- **WHEN** el único torneo en vivo empieza mañana
- **THEN** no se destaca en la portada, y `/live` enlaza a los próximos, donde aparece con su fecha de inicio

#### Scenario: Terminado
- **WHEN** un torneo en vivo terminó
- **THEN** aparece en `/live?state=finished` con su campeón

### Requirement: Calendario de rondas
La página SHALL mostrar todas las rondas con su estado: cerrada, en curso con su cierre, o por venir con su cierre. En pantallas angostas SHALL verse primero la
ronda en curso.

#### Scenario: Ronda en curso
- **WHEN** un torneo de 16 con rondas de 1 día está en cuartos
- **THEN** octavos aparece cerrada, y cuartos, semifinales y final con el día y la hora en que cierra cada una

### Requirement: Avance del voto
Con sesión y la ronda abierta, la página SHALL decir cuántos cruces faltan por votar y mantenerlo a la vista al bajar por los cruces. Con más de dos cruces SHALL
ofrecer ir al siguiente sin votar. Con todos votados SHALL decir cuándo empieza la ronda siguiente, o que falta el cierre de la final, y ofrecer compartir.

#### Scenario: Votar uno
- **WHEN** alguien vota uno de los 4 cruces de la ronda
- **THEN** la página dice que faltan 3 de 4

#### Scenario: Siguiente sin votar
- **WHEN** en una ronda de 16 cruces toca «Siguiente sin votar»
- **THEN** la página va al próximo cruce que no votó y el foco queda en él

#### Scenario: Todos votados
- **WHEN** vota el último cruce de semifinales
- **THEN** ve cuándo empieza la final y que puede cambiar sus votos hasta entonces

### Requirement: Cuadro del torneo en vivo
El cuadro SHALL mostrar la imagen de cada participante, quién avanzó y el resultado de los cruces cerrados, con el criterio si hubo desempate. Hasta 16
participantes en escritorio SHALL dibujarse en espejo con la final al centro; en pantallas angostas y desde 32, por ronda, sin desplazamiento horizontal
de la página ni del cuadro. La regla de desempate SHALL estar en una ayuda junto al título.

#### Scenario: Teléfono
- **WHEN** se abre un torneo de 16 en una pantalla de 390 px
- **THEN** se ve la ronda en curso y se puede elegir otra, sin arrastrar el cuadro de lado

#### Scenario: Desempate
- **WHEN** un cruce cerró empatado y pasó el de mejor siembra
- **THEN** el cuadro dice que se decidió por siembra

### Requirement: Campeón del torneo en vivo
Terminado, la página SHALL abrir con el campeón, su imagen, a quién le ganó en cada ronda y con qué resultado, y compartir. Si quien mira votó, SHALL decir en
cuántos de los cruces que votó avanzó su elección.

#### Scenario: Terminado
- **WHEN** se abre un torneo de 8 terminado
- **THEN** se ve al campeón con sus 3 rivales y el resultado de cada cruce

#### Scenario: Aciertos
- **WHEN** quien mira votó 5 de los 7 cruces y en 4 avanzó su elección
- **THEN** ve que votó al que avanzó en 4 de 5

### Requirement: Créditos de las fotos en vivo
Donde se muestren fotos de artistas, la página SHALL dar autor y licencia de cada una, con sus enlaces. Las portadas SHALL NOT mostrarse a más de 250 px.

#### Scenario: Foto sin licencia
- **WHEN** un artista del torneo no tiene una foto con autor y licencia
- **THEN** se muestran sus iniciales

### Requirement: Página del duelo en vivo
La página de un duelo canción por canción en vivo SHALL mostrar los dos lados y una fila por cruce, con lo de cada lado en su columna. Tocar una canción o un
disco SHALL votarlo y tocar el otro SHALL cambiarlo; retirar el voto SHALL poder hacerse en la página del cruce, enlazada desde su fila. El reparto de un cruce SHALL verse solo tras votarlo. El marcador MUST
NOT mostrarse ni enviarse al navegador antes del cierre. SHALL decir cuántos cruces faltan por votar y llevar al siguiente.

#### Scenario: Votar un cruce
- **WHEN** alguien con sesión toca una canción de un cruce abierto
- **THEN** su voto queda registrado, ve el reparto de ese cruce y el marcador sigue tapado

#### Scenario: Siguiente sin votar
- **WHEN** a alguien le faltan 3 de 12 cruces y toca «Siguiente sin votar»
- **THEN** la página lo lleva al primero que le falta

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión toca una canción
- **THEN** se le invita a entrar para votar y no se registra ningún voto

#### Scenario: Programado
- **WHEN** se abre un duelo que todavía no empieza
- **THEN** se ven los cruces sin poder votar y cuándo empieza

#### Scenario: Terminado
- **WHEN** se abre un duelo que cerró 7 a 5
- **THEN** se ve el marcador, quién ganó, el reparto de cada cruce y, si votó, en cuántos coincidió

### Requirement: El duelo en vivo en las listas
Un duelo en vivo SHALL aparecer donde aparecen los torneos en vivo, nombrado «Canción por canción» o «Disco por disco», con sus dos lados y su cantidad de cruces, sin
nombre de ronda. Quién ganó SHALL verse solo tras el cierre.

#### Scenario: En la lista
- **WHEN** hay un duelo en vivo abierto entre dos discos con 12 cruces
- **THEN** `/live` lo muestra con las portadas de los dos discos, «12 cruces» y cuándo cierra

#### Scenario: Buscar por el disco
- **WHEN** alguien busca en Torneos el nombre de uno de los dos discos
- **THEN** el duelo aparece

### Requirement: Imagen del duelo en vivo
Un duelo en vivo SHALL compartirse con la imagen de «Canción por canción», sin marcador hasta el cierre y con él después. SHALL NOT ofrecer video.

#### Scenario: Compartir abierto
- **WHEN** se comparte un duelo en vivo que se está votando
- **THEN** la imagen muestra los dos lados sin marcador

