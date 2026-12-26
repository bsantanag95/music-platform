## MODIFIED Requirements

### Requirement: Filtrar por estado, tipo y género

La lista SHALL filtrar por estado con `?state=`: abiertos, próximos, terminados o todos; por defecto, abiertos. Un cuadro y un enfrentamiento directo
siempre están abiertos; un torneo en vivo y una liga, según su calendario. SHALL filtrar por artistas, músicos, discos o canciones con
`?type=`, y por familia de género con `?genre=`. «Músicos» son los torneos con instrumento y «Artistas», los de artistas sin él. Un torneo pertenece a una familia si al menos la mitad de sus participantes la tiene, según el artista, el disco o el
artista principal de la canción. MUST ofrecer solo las familias con resultados en los demás filtros, y ninguna si son menos de dos. Las escenas ofrecidas MUST ir en su propia fila,
«Escena», aparte de la fila «Género», con el mismo parámetro: elegir una reemplaza a la otra. Los filtros
MUST combinarse, MUST vivir en la dirección, MUST poder quitarse juntos y MUST funcionar sin JavaScript. Cambiar uno MUST volver a la primera
página. Con 12 torneos o menos en total y sin filtros en la dirección, los controles MUST omitirse.

#### Scenario: Terminados
- **WHEN** se elige "Terminados"
- **THEN** aparecen los torneos en vivo y las ligas que terminaron, con su ganador, y ningún cuadro ni enfrentamiento

#### Scenario: Género por mayoría
- **WHEN** un cuadro de 8 artistas tiene 4 con géneros de la familia metal y 1 con géneros de la familia pop
- **THEN** aparece al filtrar por metal y no al filtrar por pop

#### Scenario: Sin resultados en este estado
- **WHEN** no hay torneos en vivo abiertos y uno empieza mañana
- **THEN** la vista En vivo lo dice y enlaza a los próximos

#### Scenario: Poco contenido
- **WHEN** hay 5 torneos en total
- **THEN** se ven sin búsqueda ni filtros

#### Scenario: Músicos
- **WHEN** hay un cuadro de guitarristas y uno de artistas y se elige «Músicos»
- **THEN** aparece solo el de guitarristas, con su instrumento a la vista

#### Scenario: Escenas en su fila
- **WHEN** hay torneos de la familia pop y de la escena K-pop y Corea
- **THEN** la fila «Género» ofrece Pop y la fila «Escena», K-pop y Corea

### Requirement: Los más coronados por género
La página completa de «Los más coronados» SHALL permitir filtrar el ranking de un tipo por familia de género. Un participante SHALL entrar en
una familia si una de sus 3 primeras etiquetas de estilo pertenece a ella, con el mismo umbral y el mismo orden que el ranking completo, y el
puesto SHALL calcularse dentro del género. Solo SHALL ofrecerse las familias con alguien en el ranking de ese tipo, y las escenas SHALL ir
en una fila aparte de los demás géneros.

#### Scenario: Discos de metal
- **WHEN** alguien abre los más coronados de Discos y elige Metal
- **THEN** ve solo los discos con una etiqueta de metal entre sus 3 primeras, numerados desde 1

#### Scenario: Género sin nadie
- **WHEN** se pide un género en el que nadie de ese tipo pasa el umbral
- **THEN** la página muestra el estado vacío y permite volver a «Todos»
