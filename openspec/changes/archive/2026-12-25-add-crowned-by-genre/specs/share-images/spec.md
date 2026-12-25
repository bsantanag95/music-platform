## ADDED Requirements

### Requirement: Imagen de los más coronados por género
La imagen de «Los más coronados» SHALL admitir un género: con él, el título SHALL nombrar el tipo y el género y la tabla SHALL ser la del
ranking filtrado, y el enlace SHALL llevar a la página completa con ese tipo y ese género. Un género sin nadie en el ranking SHALL NOT tener
imagen propia.

#### Scenario: Compartir los discos de metal
- **WHEN** alguien comparte los más coronados de Discos con Metal elegido
- **THEN** la imagen dice «Los más coronados · Discos · Metal» y el enlace abre esa página filtrada
