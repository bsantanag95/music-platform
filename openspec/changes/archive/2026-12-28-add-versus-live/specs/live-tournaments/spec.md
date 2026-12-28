## MODIFIED Requirements

### Requirement: Crear un torneo en vivo
El sistema SHALL permitir crear un torneo en vivo a cuentas con permiso editorial, sin tope, y a cuentas con al menos 30 días, con a lo sumo uno
sin terminar. SHALL exigir actividad social permitida, título de 1 a 100 caracteres, 4, 8, 16, 32 o 64 participantes distintos del mismo tipo,
rondas de 1 hora, 1 día o 3 días, e inicio inmediato o dentro de los próximos 14 días. Un duelo canción por canción en vivo SHALL seguir las mismas reglas,
salvo la cantidad: de 3 a 20 cruces, con las comprobaciones de «Canción por canción».

#### Scenario: Cuenta nueva
- **WHEN** una cuenta de 5 días sin permiso editorial crea un torneo en vivo
- **THEN** la respuesta es `403` con `LIVE_NOT_ELIGIBLE`

#### Scenario: Segundo torneo en curso
- **WHEN** una cuenta de 60 días con un torneo en vivo sin terminar crea otro
- **THEN** la respuesta es `409` con `LIVE_LIMIT_REACHED`

#### Scenario: El límite es uno solo
- **WHEN** una cuenta de 60 días con un duelo en vivo sin terminar crea un torneo en vivo de eliminación
- **THEN** la respuesta es `409` con `LIVE_LIMIT_REACHED`

#### Scenario: Canción ajena
- **WHEN** se crea un duelo en vivo entre dos discos con una canción que no es de ninguno
- **THEN** la respuesta es `400` y no se crea nada

## ADDED Requirements

### Requirement: Duelo canción por canción en vivo
Un duelo en vivo SHALL abrir todos sus cruces a la vez y cerrarlos juntos, una duración después del inicio. Al cerrar, cada cruce SHALL ser del lado con más
votos, y uno empatado, de nadie. SHALL ganar el lado con más cruces; con igualdad, el que sume más votos; si también igualan, el duelo SHALL quedar empatado.

#### Scenario: Marcador al cierre
- **WHEN** un duelo de 5 cruces cierra con 3 ganados por un lado, 1 por el otro y 1 empatado
- **THEN** gana el primero, 3 a 1

#### Scenario: Decide el total de votos
- **WHEN** un duelo cierra 2 a 2, con 9 votos en total para un lado y 7 para el otro
- **THEN** gana el de 9 votos y se dice que lo decidió el total

#### Scenario: Nadie votó
- **WHEN** un duelo cierra sin ningún voto
- **THEN** termina en empate, sin ganador

#### Scenario: Voto tarde
- **WHEN** alguien vota un cruce después del cierre
- **THEN** la respuesta es `409` con `DUEL_CLOSED`
