## MODIFIED Requirements

### Requirement: Filtrar por estado, tipo y género

La lista SHALL filtrar por estado con `?state=`: abiertos, próximos, terminados o todos; por defecto, abiertos. Un cuadro y un enfrentamiento directo
siempre están abiertos; un torneo en vivo y una liga, según su calendario. SHALL filtrar por artistas, músicos, discos o canciones con
`?type=`, y por familia de género con `?genre=`. «Músicos» son los torneos con instrumento y «Artistas», los de artistas sin él. Un torneo pertenece a una familia si al menos la mitad de sus participantes la tiene, según el artista, el disco o el
artista principal de la canción. MUST ofrecer solo las familias con resultados en los demás filtros, y ninguna si son menos de dos. Los filtros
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
