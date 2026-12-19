## MODIFIED Requirements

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
