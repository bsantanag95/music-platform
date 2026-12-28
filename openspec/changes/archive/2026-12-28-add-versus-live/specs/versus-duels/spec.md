## ADDED Requirements

### Requirement: Elegir cómo se juega
El alta de «Canción por canción» SHALL dejar elegir entre jugarlo a tu ritmo y en vivo, sin perder lo ya elegido al cambiar. En vivo SHALL pedir cuánto dura y
cuándo empieza, y SHALL avisar que es público y no se edita. A quien no puede crear torneos en vivo SHALL decirle por qué.

#### Scenario: En vivo
- **WHEN** alguien arma 12 cruces, elige «En vivo», 1 día y empezar ahora, y publica
- **THEN** llega a la página del duelo en vivo, abierto por un día

#### Scenario: Cambiar de idea
- **WHEN** alguien con los cruces armados pasa de «A tu ritmo» a «En vivo»
- **THEN** los cruces siguen como estaban

#### Scenario: Cuenta sin permiso
- **WHEN** una cuenta de 5 días abre el alta
- **THEN** «En vivo» no se puede elegir y se dice que hacen falta 30 días
