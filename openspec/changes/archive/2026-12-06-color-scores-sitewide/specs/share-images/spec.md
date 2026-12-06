## MODIFIED Requirements

### Requirement: Escala de la casa
El sistema SHALL derivar la escala de color de la nota 1–100 de la escala de niveles (`score-levels`): siete tramos
alineados a los rangos de las estrellas, 91–100, 81–90, 71–80, 61–70, 41–60, 21–40 y 1–20, con los colores y el
contraste de sus niveles: una escala semáforo de verde (91–100) a rojo (1–20), sin ningún tramo dorado. Cada tramo SHALL garantizar un contraste
de al menos 4.5:1 entre el número y su fondo. Una nota expresada solo en estrellas SHALL ubicarse en
el tramo de su rango y mostrarse como estrellas; el sistema SHALL NOT derivar un número 1–100 de las
estrellas para mostrarlo. La leyenda SHALL mostrar los tramos como rangos numéricos, no como
adjetivos ni como nombres de nivel.

#### Scenario: Nota detallada
- **WHEN** se ubica una nota de 86
- **THEN** cae en el tramo 81–90 y se muestra el número 86

#### Scenario: Solo estrellas
- **WHEN** se ubica una valoración de 4.5★ sin nota detallada
- **THEN** cae en el tramo 81–90 y se muestra "4.5★", sin ningún número 1–100

#### Scenario: Dorado reservado
- **WHEN** se colorean notas de 95 y de 88
- **THEN** ninguna usa un tono dorado: la de 95 lleva el verde intenso de Muy alto y la de 88 el verde de Alto

#### Scenario: Notas bajas separadas
- **WHEN** se colorean notas de 35 y de 15
- **THEN** caen en los tramos 21–40 y 1–20, con colores distintos

#### Scenario: Mismo color que la biblioteca
- **WHEN** se colorea una nota de 72 en una imagen y en `/me/ratings`
- **THEN** las dos usan el color del nivel Medio alto

### Requirement: Imagen de una tier list
El sistema SHALL generar la imagen de una tier list con sus siete niveles en orden, vacíos incluidos, cada uno con su etiqueta sobre el color de
su tramo de la escala de la casa, que no cambia con la etiqueta. La bandeja SHALL NOT aparecer. Los primeros 10 discos, desde el nivel más alto y
en su orden, SHALL llevar carátula; el resto SHALL ir como ficha de texto con su título. La imagen SHALL llevar título, nombre y `@usuario`, firma y
créditos, y las notas solo si la tier list las muestra. Los formatos SHALL ser `post` (por defecto), `link` y `story`; en `link`, los tres primeros
niveles con discos. Una tier list que un anónimo no puede ver SHALL responder con la imagen genérica.

#### Scenario: Más de 10 discos
- **WHEN** se genera la imagen de una tier list con 14 discos en niveles
- **THEN** los 10 primeros desde S llevan carátula y los otros 4 van como fichas de texto

#### Scenario: Bandeja
- **WHEN** una tier list tiene 3 discos en la bandeja
- **THEN** la imagen no los muestra

#### Scenario: Etiqueta cambiada
- **WHEN** el dueño renombra el nivel S como "Dios"
- **THEN** la imagen muestra "Dios" sobre el color del tramo 91–100

#### Scenario: Formato ajeno
- **WHEN** se pide la imagen `square` de una tier list
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`

#### Scenario: Siete niveles
- **WHEN** se genera la imagen `post` de una tier list con discos solo en S y en F
- **THEN** la imagen muestra las siete filas, de S a F, con F en el color del tramo 1–20
