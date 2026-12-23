## MODIFIED Requirements

### Requirement: Resultado recalculado y guardado
El resultado de la comunidad SHALL recalcularse cuando cambian las elecciones que cuentan en un torneo (en segundo plano,
sin demorar a quien elige) y SHALL guardarse por torneo: campeón, finalista, posición alcanzada por cada participante,
número de jugadas y estadísticas por participante. Las superficies que lo muestran (página del torneo, palmarés en el catálogo) SHALL leer lo guardado.
El cálculo SHALL ser determinista: con las mismas preferencias, el mismo resultado.

#### Scenario: Nueva jugada
- **WHEN** alguien completa su cuadro de un torneo con 4 jugadas
- **THEN** poco después la página del torneo muestra 5 jugadas y el resultado recalculado

## ADDED Requirements

### Requirement: Estadísticas del torneo
La página de un torneo de cuadro SHALL mostrar, desde 3 jugadas, una tabla con cada participante y: en cuántos cuadros
terminados fue elegido campeón y su porcentaje; en cuántos llegó a la final; cuántos cruces ganó sobre los que jugó y su
porcentaje; y hasta qué ronda llega normalmente (la mediana de la ronda alcanzada en los cuadros terminados, la menor de
las dos centrales si son pares). SHALL contar las mismas jugadas que el cuadro de la comunidad y solo las elecciones
hechas a mano; un cuadro SHALL considerarse terminado si su final se eligió a mano. La tabla SHALL ordenarse por veces
campeón, luego veces en la final, luego cruces ganados y luego la siembra, y SHALL no mostrar nombres de quienes jugaron.
Con menos de 3 jugadas SHALL no mostrarse.

#### Scenario: Veces campeón
- **WHEN** un torneo tiene 10 cuadros terminados y en 4 la gente eligió campeón a A
- **THEN** la fila de A dice que fue campeón 4 veces, el 40 %, y aparece antes que quienes lo fueron menos

#### Scenario: Lo automático no cuenta
- **WHEN** alguien resuelve a mano solo los primeros cruces y el resto se completa en automático
- **THEN** sus cruces a mano suman a «Cruces», pero su cuadro no cuenta como terminado ni suma campeón ni final

#### Scenario: Ronda típica
- **WHEN** en 5 cuadros terminados B quedó eliminado en cuartos, cuartos, semifinales, final y final
- **THEN** la fila de B dice que llega a semifinales

#### Scenario: Pocas jugadas
- **WHEN** un torneo tiene 2 jugadas
- **THEN** su página no muestra la tabla de estadísticas
