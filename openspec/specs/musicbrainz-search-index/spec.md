# musicbrainz-search-index Specification

## Purpose
Índice local de artistas y discos de MusicBrainz: de dónde sale, cómo se carga y se consulta, y con qué orden y calidad responde.
## Requirements
### Requirement: Origen y licencia del índice

El índice SHALL construirse solo con el volcado principal de MusicBrainz (`mbdump.tar.bz2`, CC0), con su suma SHA-256 comprobada. El cargador SHALL
rechazar, sin modificar el índice, un archivo que contenga tablas del volcado derivado, cuya licencia no permite uso comercial.

#### Scenario: Volcado derivado

- **WHEN** se intenta cargar un archivo que contiene `release_group_meta`
- **THEN** la carga termina con error, nombra la tabla y el índice en servicio no cambia

#### Scenario: Archivo dañado

- **WHEN** la suma del archivo no coincide con la publicada
- **THEN** la carga termina con error antes de leer ninguna tabla

### Requirement: Índice opcional en su propia base

El índice SHALL vivir en una base distinta de la principal, indicada por `MB_INDEX_DATABASE_URL`. Sin esa variable la aplicación SHALL funcionar igual que
sin índice. El cargador SHALL negarse a escribir si la variable apunta a la base principal.

#### Scenario: Sin configurar

- **WHEN** la aplicación arranca sin `MB_INDEX_DATABASE_URL`
- **THEN** arranca sin avisos de error y la búsqueda se comporta como antes

#### Scenario: Apunta a la base principal

- **WHEN** `MB_INDEX_DATABASE_URL` y `DATABASE_URL` señalan la misma base
- **THEN** el cargador termina con error sin crear ni borrar nada

### Requirement: Carga completa o ninguna

Una carga SHALL preparar el índice nuevo aparte y ponerlo en servicio en una sola operación, después de comprobar que cada tabla tiene filas y que no perdió
más del 5 % respecto del índice en servicio. Si falla en cualquier punto, el índice anterior SHALL seguir respondiendo. Dos cargas SHALL NOT correr a la vez.

#### Scenario: Consulta durante la carga

- **WHEN** alguien consulta el índice mientras se prepara otro
- **THEN** recibe los resultados del índice anterior completo

#### Scenario: Volcado incompleto

- **WHEN** el índice nuevo tiene la mitad de discos que el que está en servicio
- **THEN** la carga termina con error y el anterior sigue en servicio

#### Scenario: Dos cargas a la vez

- **WHEN** se lanza una carga mientras otra está en curso
- **THEN** la segunda termina con error sin tocar nada

### Requirement: Consulta de artistas y discos

La consulta SHALL encontrar artistas por nombre o alias y discos por título o por artista y título en cualquier orden, sin distinguir mayúsculas, acentos ni
puntuación. SHALL ordenar primero la coincidencia exacta, después la palabra completa, después el prefijo y después el resto; dentro de cada nivel, por
notoriedad. Solo si no hay ninguna coincidencia SHALL buscar nombres parecidos. SHALL devolver los resultados por páginas y con un total, que puede estar
acotado.

#### Scenario: Disco con homónimos

- **WHEN** se consulta `thriller` en discos
- **THEN** el primero es el de Michael Jackson

#### Scenario: Título famoso que también es el nombre de un artista

- **WHEN** se consulta `rumours` en discos y existe un artista poco conocido llamado Rumours
- **THEN** el disco de Fleetwood Mac va antes que los de ese artista

#### Scenario: Palabra de dos letras

- **WHEN** se consulta `u2 war` en discos
- **THEN** el primero es *War* de U2

#### Scenario: Puntuación distinta

- **WHEN** se consulta `jesse & joy` o `jesse joy` en artistas
- **THEN** las dos dan a Jesse & Joy en primer lugar

#### Scenario: Artista y título

- **WHEN** se consulta `kiss destroyer` o `destroyer kiss` en discos
- **THEN** el primero es *Destroyer* de KISS

#### Scenario: Errata

- **WHEN** se consulta `radiohed` en artistas y ningún nombre lo contiene
- **THEN** Radiohead está entre los tres primeros

### Requirement: Calidad medida

El proyecto SHALL conservar un conjunto de consultas con su respuesta esperada y un comando que mida aciertos y tiempos sobre el índice cargado. El índice
SHALL NOT ponerse en uso en la búsqueda si acierta menos que el estudio de 2026-12-28: 49 de 50 artistas y 27 de 29 discos en primer lugar.

#### Scenario: Evaluar un índice

- **WHEN** se corre la evaluación
- **THEN** informa aciertos en primer lugar y entre los tres primeros, p50 y p95, y lista las consultas falladas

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

