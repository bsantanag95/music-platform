## ADDED Requirements

### Requirement: Recarga programada

El índice SHALL poder recargarse cada semana sin intervención, desde el último volcado publicado por MusicBrainz y sin guardar el archivo en disco. La recarga
programada SHALL estar apagada hasta que se active de forma explícita. Si el último volcado ya está en servicio, SHALL terminar bien sin cambiar nada.

#### Scenario: Semana normal

- **WHEN** llega la hora programada y hay un volcado más nuevo que el que está en servicio
- **THEN** el índice se arma, se comprueba y pasa a responder con los datos nuevos

#### Scenario: Descarga cortada

- **WHEN** la conexión se corta a mitad del volcado
- **THEN** la descarga sigue donde iba, y si no lo logra tras varios intentos la recarga falla sin tocar el índice en servicio

#### Scenario: Volcado dañado

- **WHEN** la suma del archivo no coincide con la publicada
- **THEN** no se publica nada

#### Scenario: Sin novedades

- **WHEN** el último volcado es el que ya está en servicio
- **THEN** la recarga termina bien sin descargarlo

### Requirement: Aciertos mínimos antes de publicar

Antes de ponerse en servicio, un índice recargado de forma programada SHALL dar primero lo esperado en al menos 47 de las 50 búsquedas de artistas y 26 de las 29 de
discos de la lista fija. Si no llega, SHALL NOT publicarse.

#### Scenario: Orden roto

- **WHEN** el índice nuevo tiene todas las filas pero acierta 15 de 29 discos
- **THEN** la recarga falla y sigue respondiendo el índice anterior

### Requirement: Publicación en otra base

El índice SHALL poder armarse en una base y publicarse en otra, a la que llegan solo las tablas terminadas. La publicación SHALL cumplir las mismas reglas que la
carga: todo o nada, una a la vez y solo en una base destinada al índice. Una corrida de prueba SHALL hacer todas las comprobaciones sin publicar.

#### Scenario: Fallo durante el envío

- **WHEN** la conexión con la base de destino se corta a mitad de la copia
- **THEN** la base de destino sigue respondiendo con su índice anterior

#### Scenario: Destino equivocado

- **WHEN** la dirección de destino es la base principal
- **THEN** la recarga se niega a escribir

#### Scenario: Corrida de prueba

- **WHEN** se lanza en modo de prueba
- **THEN** informa filas, aciertos, tiempo y disco, y no escribe en la base de destino

### Requirement: Antigüedad vigilada

La aplicación SHALL exponer la fecha del volcado en servicio como métrica, sin consultar la base del índice solo para eso. SHALL haber una alerta cuando esa fecha
tenga más de 16 días y otra cuando más del 10 % de las búsquedas que intentaron usar el índice acaben en MusicBrainz por tiempo, error o pausa. Un índice viejo
SHALL seguir respondiendo.

#### Scenario: Dos recargas perdidas

- **WHEN** el volcado en servicio tiene 17 días
- **THEN** se dispara la alerta y las búsquedas siguen usando el índice

#### Scenario: Nadie busca

- **WHEN** se leen las métricas y no hubo ninguna búsqueda
- **THEN** no se abre ninguna conexión con la base del índice
