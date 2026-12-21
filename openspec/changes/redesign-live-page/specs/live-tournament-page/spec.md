## MODIFIED Requirements

### Requirement: Página del torneo en vivo
`/live/<id>` SHALL mostrar título, cuenta regresiva de la ronda en curso, todos los cruces de esa ronda para votar en la misma página, el cuadro completo y,
terminado, el campeón. Cada lado de un cruce SHALL mostrar la foto o la portada del participante, o sus iniciales si no tiene, y tocarla SHALL votarlo. El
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

## ADDED Requirements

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
