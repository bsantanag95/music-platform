## ADDED Requirements

### Requirement: Filtros rápidos y tiempo máximo

La consulta SHALL aceptar tipo de artista, categorías de disco y década, con el mismo significado que en el catálogo propio. SHALL cortarse al pasar 1 s, y tras
varios fallos seguidos SHALL dejar de consultarse durante un plazo corto. SHALL informar el nivel y la notoriedad de cada resultado, si el total está acotado y
cuántos nombres exactos hay.

#### Scenario: Disco de una década
- **WHEN** se consulta `destroyer` en discos de estudio de 1970 a 1979
- **THEN** el primero es el de KISS y ninguno es de otra década

#### Scenario: Fallos seguidos
- **WHEN** la base del índice deja de responder y llegan varias búsquedas
- **THEN** solo las primeras esperan el corte; las siguientes van directo a MusicBrainz

### Requirement: Lo notorio primero

La búsqueda de nombres que contienen el texto SHALL recorrer antes los discos con dos ediciones o más y los artistas con alguno de ellos, y el resto solo si
faltan candidatos: 200 sin filtros, una página con un filtro y ninguno con dos. Si el resto tarda y ya hay candidatos, SHALL devolver esos. Lo que no se
recorrió SHALL avisarse con el total acotado.

#### Scenario: Palabra muy común
- **WHEN** se consulta `time` en discos y se reúnen 200 candidatos entre los notorios
- **THEN** no se recorren los discos de una sola edición
