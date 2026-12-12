# live-tournaments Specification

## Purpose
Torneos de eliminación directa por rondas con calendario, que todo el mundo vota a la vez: quién los crea, cuándo se vota, cómo se cierran las rondas y cómo se desempata.
## Requirements
### Requirement: Crear un torneo en vivo
El sistema SHALL permitir crear un torneo en vivo a cuentas con permiso editorial, sin tope, y a cuentas con al menos 30 días, con a lo sumo uno
sin terminar. SHALL exigir actividad social permitida, título de 1 a 100 caracteres, 4, 8, 16, 32 o 64 participantes distintos del mismo tipo,
rondas de 1 hora, 1 día o 3 días, e inicio inmediato o dentro de los próximos 14 días.

#### Scenario: Cuenta nueva
- **WHEN** una cuenta de 5 días sin permiso editorial crea un torneo en vivo
- **THEN** la respuesta es `403` con `LIVE_NOT_ELIGIBLE`

#### Scenario: Segundo torneo en curso
- **WHEN** una cuenta de 60 días con un torneo en vivo sin terminar crea otro
- **THEN** la respuesta es `409` con `LIVE_LIMIT_REACHED`

### Requirement: Rondas con ventana
La ronda `k` SHALL abrir en el inicio más `k − 1` duraciones y cerrar una duración después. Cada cruce SHALL ser un duelo propio que se vota,
cambia o retira solo con su ronda abierta (`DUEL_CLOSED`, 409), también respaldado en la base.

#### Scenario: Voto tarde
- **WHEN** alguien vota un cruce cuya ronda cerró
- **THEN** la respuesta es `409` con `DUEL_CLOSED` y el resultado no cambia

### Requirement: Cierre de ronda
Al leer un torneo con una ronda vencida, el sistema SHALL congelar los votos de sus cruces, decidir cada ganador y crear los cruces de la ronda
siguiente; tras la final SHALL darlo por terminado con su campeón. Dos lecturas simultáneas SHALL cerrar una sola vez.

#### Scenario: Dos rondas vencidas
- **WHEN** nadie abrió el torneo durante dos rondas y alguien lo abre
- **THEN** las dos quedan cerradas en orden y se ve la ronda abierta en ese momento

### Requirement: Desempate
Con igualdad de votos SHALL ganar quien tenga más votos en el enfrentamiento directo del par; si igualan, la mejor nota media de la casa; si
igualan, la mejor siembra. El criterio SHALL quedar guardado y verse en el cruce.

#### Scenario: Sin votos ni historial
- **WHEN** un cruce cierra 0–0 sin enfrentamiento directo ni notas
- **THEN** avanza la mejor siembra y el cruce lo indica

### Requirement: Señal de voto inflado
Quien tiene permiso para moderar contenido SHALL ver una señal en los cruces donde un lado reúne al menos 10 votos y la mitad o más son de
cuentas con menos de 7 días al votar. La señal SHALL NOT cambiar el resultado ni verse para nadie más.

#### Scenario: Cuentas nuevas
- **WHEN** un lado tiene 12 votos y 9 son de cuentas creadas ayer
- **THEN** quien modera ve la señal y el resto no

### Requirement: Moderación del torneo en vivo
Quien modera SHALL poder ocultar y restaurar un torneo en vivo. Oculto, su página SHALL dar 404 y sus duelos mostrar la miga sin título.

#### Scenario: Ocultar
- **WHEN** se oculta un torneo en vivo
- **THEN** su página da 404 y no aparece en Torneos

