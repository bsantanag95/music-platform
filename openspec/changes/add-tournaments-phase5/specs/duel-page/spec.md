## ADDED Requirements

### Requirement: Duelos de liga
Un duelo de liga SHALL mostrar la miga de su liga (liga, división y jornada) y su ventana: abierto con su cierre, o cerrado con el reparto y
los puntos. SHALL poder votarse, cambiarse o retirarse solo con la ventana abierta (`DUEL_CLOSED`, 409, fuera de ella). Al cerrar, el
reparto SHALL verse sin votar.

#### Scenario: Votar fuera de plazo
- **WHEN** alguien vota en un duelo de liga cuya jornada cerró
- **THEN** la respuesta es `409` con `DUEL_CLOSED` y el voto no cambia

#### Scenario: Duelo cerrado
- **WHEN** se abre un duelo de liga cerrado sin haber votado
- **THEN** se ven el reparto y los puntos del partido
