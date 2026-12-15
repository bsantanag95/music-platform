## ADDED Requirements

### Requirement: Puntaje 1–100 en la valoración de pista en línea
El panel de valoración en línea de una pista SHALL ofrecer, junto a las estrellas, la casilla del puntaje 1–100 con el
puntaje vigente de la pista y, mientras no tenga puntaje, las cifras de la banda de sus estrellas para elegir con un clic.
Escribir o elegir un puntaje SHALL guardar solo el puntaje y las estrellas SHALL derivarse de él; la fila SHALL reflejar de
inmediato las estrellas derivadas. Si el guardado falla, SHALL restaurarse el valor anterior y mostrarse un error.

#### Scenario: Escribir un puntaje
- **WHEN** un usuario abre Valorar en una pista sin nota y escribe 88 en la casilla
- **THEN** la pista queda con 4 estrellas y puntaje 88, y la fila muestra las 4 estrellas

#### Scenario: Elegir una cifra de la banda
- **WHEN** la pista tiene 3 estrellas sin puntaje y el usuario pulsa una cifra de la banda 71–80
- **THEN** se guarda ese puntaje y las estrellas siguen en 3

#### Scenario: Falla el guardado
- **WHEN** el guardado del puntaje falla
- **THEN** se restauran las estrellas y el puntaje anteriores y se muestra el error de la fila
