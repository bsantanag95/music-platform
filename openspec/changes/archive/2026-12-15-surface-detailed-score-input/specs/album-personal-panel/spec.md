## REMOVED Requirements

### Requirement: Puntaje detallado con deslizador

**Reason**: El diálogo escondía el puntaje detrás de un botón sin texto.
**Migration**: Lo reemplaza «Puntaje detallado a la vista».

## ADDED Requirements

### Requirement: Puntaje detallado a la vista

La fila de la nota SHALL mostrar siempre, junto a las estrellas, una casilla «/100» con el puntaje vigente sobre el
color de su nivel, o vacía («––») si no hay. Escribir un entero de 1 a 100 y confirmar con Enter o al salir de la
casilla SHALL guardar solo el puntaje; las estrellas SHALL ser las de su banda. Escape SHALL descartar lo escrito.
Una entrada vacía, no entera o fuera de 1–100 SHALL descartarse sin guardar. Con estrellas y sin puntaje, el panel
SHALL mostrar debajo las cifras de la banda de esas estrellas, y elegir una SHALL guardarla de inmediato. Si el
guardado falla, SHALL restaurarse el valor anterior y mostrarse un error. Con valoración, el panel SHALL ofrecer
destacarla o quitarla de destacadas y borrarla. El panel SHALL ofrecer la tabla de bandas desde un botón «?».

#### Scenario: Escribir el puntaje sin estrellas

- **WHEN** una persona sin valoración escribe 93 en la casilla y pulsa Enter
- **THEN** se guarda, las estrellas muestran 4½ y la casilla muestra 93

#### Scenario: Elegir de la banda

- **WHEN** una persona marca 4★
- **THEN** aparecen las cifras 86 a 90, y al elegir 88 la casilla muestra 88 y la tira se oculta

#### Scenario: Entrada inválida

- **WHEN** una persona con 88 escribe 140 y sale de la casilla
- **THEN** no se guarda nada y la casilla vuelve a 88

## MODIFIED Requirements

### Requirement: Cambio de estrellas con puntaje detallado

Cada valor de estrellas tiene su propio tramo de puntaje detallado, así que al cambiar las
estrellas el puntaje vigente deja de ser coherente. En ese caso el panel SHALL guardar la
valoración sin puntaje detallado y SHALL avisar de forma accesible qué puntaje se quitó,
y SHALL mostrar las cifras de la banda nueva para afinar otra vez.

#### Scenario: Puntaje incoherente

- **WHEN** un usuario con 5★ · 98 elige 3★
- **THEN** se guarda 3★ sin puntaje detallado, el panel avisa que se quitó el 98 y ofrece las cifras 71 a 80
