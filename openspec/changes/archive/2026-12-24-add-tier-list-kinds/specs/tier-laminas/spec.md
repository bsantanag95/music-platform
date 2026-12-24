## MODIFIED Requirements

### Requirement: Tier list de discos o canciones
Una persona con sesión SHALL poder crear una tier list de discos, de canciones, de artistas, de músicos de un instrumento o
personalizada, con título, siete niveles en orden fijo (S, A, B, C, D, E y F) y una bandeja "Sin escuchar / sin valorar". Una
tier list SHALL tener un solo tipo de ítem. Cada ítem SHALL estar en un nivel o en la bandeja, sin repetidos, con un orden dentro
de cada uno. Una tier list SHALL tener como máximo 50 ítems, contando la bandeja.

#### Scenario: Disco repetido
- **WHEN** una persona intenta agregar un disco que ya está en su tier list
- **THEN** la tier list no cambia

#### Scenario: Tier list de canciones
- **WHEN** una persona crea una tier list de canciones desde un disco
- **THEN** la tier list guarda canciones y la imagen usa la carátula de su disco

#### Scenario: Tipo equivocado
- **WHEN** una persona intenta agregar una canción a una tier list de discos
- **THEN** la API responde `400` con `VALIDATION_ERROR`

#### Scenario: Nivel fuera de rango
- **WHEN** se intenta guardar un ítem con nivel 7
- **THEN** la base lo rechaza con su `CHECK`

#### Scenario: Artista en una tier list de discos
- **WHEN** una persona intenta agregar un artista a una tier list de discos
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Títulos en la imagen de una tier list
Una tier list SHALL tener la opción «Títulos en la imagen», guardada en la tier list y apagada al nacer, que el dueño
cambia desde su editor. Encendida, la imagen para compartir y la vista previa del enlace SHALL llevar el título de cada
elemento con imagen en una franja oscura sobre la parte de abajo de la imagen, sin achicarla: el título de un disco o una
canción, el nombre de un artista o un músico, y en un elemento propio su texto para la imagen o, si no tiene, su nombre.
Con fichas de menos de 56 px la franja SHALL omitirse. Una ficha sin imagen ya muestra su título y SHALL NOT llevar
franja. Apagada, la imagen SHALL mostrar solo las imágenes.

#### Scenario: Títulos encendidos
- **WHEN** el dueño enciende «Títulos en la imagen» y comparte su tier list
- **THEN** cada carátula de la imagen lleva el título de su disco en una franja abajo

#### Scenario: Títulos apagados
- **WHEN** una tier list tiene la opción apagada
- **THEN** la imagen muestra solo las carátulas, como hasta ahora

#### Scenario: Ficha chica
- **WHEN** la tier list tiene tantos discos que las fichas de la imagen quedan de menos de 56 px
- **THEN** las fichas van sin franja

#### Scenario: Artistas con títulos
- **WHEN** una tier list de artistas tiene los títulos encendidos
- **THEN** la foto de cada artista lleva su nombre en la franja

## ADDED Requirements

### Requirement: Tier list de artistas
Una tier list de artistas SHALL tener artistas del catálogo como elementos y SHALL poder prellenarse eligiéndolos a mano, con
los integrantes de una banda o con los artistas que sigue el dueño (los 50 más recientes). Cada artista SHALL ubicarse en el
nivel que corresponde a la nota de artista del dueño, con las mismas bandas que los discos; sin nota, SHALL ir a la bandeja.
La imagen de cada artista SHALL ser su foto, o la carátula que lo representa si no tiene foto.

#### Scenario: Desde los integrantes de una banda
- **WHEN** una persona crea una tier list de artistas con los integrantes de Mötley Crüe
- **THEN** la tier list trae a cada integrante, ubicado según la nota que les dio, y los que no tienen nota en la bandeja

#### Scenario: Desde los artistas que sigo
- **WHEN** una persona que sigue 12 artistas crea una tier list desde sus seguidos
- **THEN** la tier list trae esos 12 artistas

#### Scenario: Banda sin integrantes cargados
- **WHEN** una persona elige una banda que aún no tiene integrantes en el catálogo
- **THEN** la tier list se crea vacía y el editor ofrece añadir artistas a mano

### Requirement: Tier list de músicos
Una tier list de músicos SHALL tener un instrumento, elegido al crearla, y solo personas como elementos. SHALL poder prellenarse
eligiéndolos a mano, con los integrantes de una banda que tocan ese instrumento o con las sugerencias de músicos de ese
instrumento. La nota de artista SHALL NOT ubicar a los músicos (todos empiezan en la bandeja) ni SHALL mostrarse. Bajo cada
músico SHALL verse hasta dos bandas donde toca el instrumento.

#### Scenario: Bajistas de una banda
- **WHEN** una persona crea una tier list de bajistas con los integrantes de Metallica
- **THEN** la tier list trae solo a quienes tocaron el bajo en Metallica, todos en la bandeja

#### Scenario: Sin notas
- **WHEN** el dueño tiene una nota de artista para un músico de su tier list de bateristas
- **THEN** la tier list no muestra esa nota ni la usa para ubicarlo

#### Scenario: Instrumento inválido
- **WHEN** se intenta crear una tier list de músicos con un instrumento que no existe
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Arma la tuya con los tipos nuevos
«Arma la tuya» desde una tier list de artistas o de músicos SHALL copiar sus elementos y el instrumento. Desde una tier list
personalizada SHALL copiar el nombre y el texto para la imagen de cada elemento visible, sin las imágenes, como elementos
nuevos de quien la arma. El estante de tier lists de un artista SHALL seguir mostrando solo tier lists de discos o canciones.

#### Scenario: Copiar una personalizada
- **WHEN** una persona arma la suya desde una tier list personalizada con imágenes
- **THEN** su copia tiene los mismos nombres y textos, como fichas de texto, y ella puede subir sus propias imágenes

#### Scenario: Copiar una de músicos
- **WHEN** una persona arma la suya desde una tier list de guitarristas
- **THEN** su copia es de guitarristas, con los mismos músicos en la bandeja
