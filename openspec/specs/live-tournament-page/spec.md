# live-tournament-page Specification

## Purpose
Página pública de un torneo en vivo: votar los cruces de la ronda abierta, seguir el cuadro y ver al campeón.
## Requirements
### Requirement: Página del torneo en vivo
`/live/<id>` SHALL mostrar título, ronda en curso con su cierre y cuenta regresiva, los cruces de la ronda para votar en la misma página, el cuadro
completo y, terminado, el campeón. El reparto de un cruce abierto SHALL verse solo tras votarlo.

#### Scenario: Votar sin salir
- **WHEN** alguien con sesión toca un lado de un cruce de la ronda abierta
- **THEN** su voto queda registrado y ve el reparto sin cambiar de página

#### Scenario: Torneo programado
- **WHEN** se abre un torneo que todavía no empieza
- **THEN** se ven los cruces de la primera ronda sin poder votar y cuándo abren

### Requirement: Refresco
Con una ronda abierta o por abrir, la página SHALL refrescarse sola cada 30 segundos mientras la pestaña esté visible y al llegar la hora de
cierre o de inicio.

#### Scenario: Cambio de ronda
- **WHEN** llega la hora de cierre con la página abierta
- **THEN** aparece la ronda siguiente sin recargar a mano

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

