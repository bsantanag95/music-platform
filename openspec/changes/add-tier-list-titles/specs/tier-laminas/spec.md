## ADDED Requirements

### Requirement: Títulos en la imagen de una tier list
Una tier list SHALL tener la opción «Títulos en la imagen», guardada en la tier list y apagada al nacer, que el dueño
cambia desde su editor. Encendida, la imagen para compartir y la vista previa del enlace SHALL llevar el título de cada
disco o canción con carátula en una franja oscura sobre la parte de abajo de la carátula, sin achicar las carátulas;
con fichas de menos de 56 px la franja SHALL omitirse. Una ficha sin carátula ya muestra su título y SHALL NOT llevar
franja. Apagada, la imagen SHALL mostrar solo las carátulas.

#### Scenario: Títulos encendidos
- **WHEN** el dueño enciende «Títulos en la imagen» y comparte su tier list
- **THEN** cada carátula de la imagen lleva el título de su disco en una franja abajo

#### Scenario: Títulos apagados
- **WHEN** una tier list tiene la opción apagada
- **THEN** la imagen muestra solo las carátulas, como hasta ahora

#### Scenario: Ficha chica
- **WHEN** la tier list tiene tantos discos que las fichas de la imagen quedan de menos de 56 px
- **THEN** las fichas van sin franja

### Requirement: Nombre al pasar el cursor
En la página pública de una tier list, en su editor y en el tier de la comunidad del artista, pasar el cursor por un
disco o canción, o enfocarlo con el teclado, SHALL mostrar de inmediato una etiqueta con su título y su artista (en el
tier de la comunidad, solo el título). La etiqueta SHALL ser decorativa: el nombre SHALL seguir en la etiqueta accesible
del enlace o del ítem.

#### Scenario: Pasar el cursor
- **WHEN** una persona pasa el cursor por la carátula de Appetite for Destruction en una tier list
- **THEN** ve encima «Appetite for Destruction» y «Guns N' Roses» sin esperar

#### Scenario: Teclado
- **WHEN** una persona llega con Tab a un disco de la tier list
- **THEN** ve la misma etiqueta mientras tiene el foco
