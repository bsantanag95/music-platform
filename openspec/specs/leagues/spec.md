# leagues Specification

## Purpose
Ligas comunitarias por jornadas: alta y límites, calendario todos contra todos, puntos por margen (T7), tabla, temporadas con ascenso y descenso, y moderación. Origen: add-tournaments-phase5, ADR 0085.
## Requirements
### Requirement: Crear una liga
Cualquier cuenta con la actividad social permitida SHALL poder crear una liga con título, tipo (artistas, discos o canciones), cadencia
(diaria o semanal), de 1 a 4 divisiones de 4 a 20 participantes y de 1 a 3 plazas de ascenso, menos de la mitad de la división más chica. Un
participante SHALL NOT repetirse. Una cuenta SHALL NOT tener más de 3 ligas con temporada en curso.

#### Scenario: Liga con dos divisiones
- **WHEN** alguien crea una liga de artistas, semanal, con dos divisiones de 6 y 2 plazas
- **THEN** queda la liga con su temporada 1 en curso y la jornada 1 abierta

#### Scenario: Cuarta liga
- **WHEN** una cuenta con 3 ligas en curso crea otra
- **THEN** la respuesta es `409` con `LEAGUE_LIMIT_REACHED`

### Requirement: Calendario por jornadas
Cada división SHALL jugar todos contra todos una vez, repartidos en jornadas por el método del círculo. La jornada `k` SHALL abrir al
cerrar la `k − 1` y durar un día o una semana según la cadencia.

#### Scenario: Seis participantes
- **WHEN** empieza una temporada con una división de 6
- **THEN** hay 5 jornadas de 3 partidos y cada par se enfrenta una vez

### Requirement: Puntos de un partido
Al cerrar, un partido SHALL repartir: con 55 % o más para el ganador, 3 y 0; con más de 50 % y menos de 55 %, 2 y 1; con igualdad (también sin
votos), 1 y 1. El resultado SHALL guardarse y no cambiar después.

#### Scenario: Victoria ajustada
- **WHEN** un partido cierra 53 a 47
- **THEN** el ganador suma 2 y el perdedor 1

#### Scenario: Sin votos
- **WHEN** un partido cierra sin votos
- **THEN** cada uno suma 1

### Requirement: Tabla
Cada división SHALL ordenarse por puntos, después por diferencia (suma de márgenes en puntos porcentuales), después por victorias y después por
el orden de alta, marcando las zonas de ascenso y descenso.

#### Scenario: Empate a puntos
- **WHEN** dos participantes tienen los mismos puntos
- **THEN** queda arriba el de mejor diferencia

### Requirement: Temporadas, ascenso y descenso
Una temporada SHALL terminar cuando cierran todos sus partidos. Quien creó la liga SHALL poder empezar la siguiente: los primeros de cada
división suben y los últimos de la de arriba bajan, tantos como plazas tenga la liga, con los mismos participantes.

#### Scenario: Subir de división
- **WHEN** termina una temporada con dos divisiones y 2 plazas, y el dueño empieza la siguiente
- **THEN** los 2 primeros de Segunda juegan en Primera y los 2 últimos de Primera en Segunda

#### Scenario: Temporada sin terminar
- **WHEN** el dueño intenta empezar otra temporada con la actual en curso
- **THEN** la respuesta es `409`

### Requirement: Moderar una liga
Quien modera SHALL poder ocultar y restaurar una liga. Una liga oculta SHALL dar 404.

#### Scenario: Liga oculta
- **WHEN** se oculta una liga
- **THEN** su página responde 404

