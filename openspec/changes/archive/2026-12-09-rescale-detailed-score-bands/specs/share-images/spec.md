## MODIFIED Requirements

### Requirement: Escala de la casa
El sistema SHALL derivar la escala de color de la nota 1–100 de la escala de niveles (`score-levels`): siete tramos
alineados a las bandas de las estrellas, 91–100, 81–90, 71–80, 61–70, 51–60, 21–50 y 1–20, con los colores y el
contraste de sus niveles: una escala semáforo de verde (91–100) a rojo (1–20), sin ningún tramo dorado. Cada tramo SHALL garantizar un contraste
de al menos 4.5:1 entre el número y su fondo. Una nota expresada solo en estrellas SHALL ubicarse en
el tramo de su banda y mostrarse como estrellas; el sistema SHALL NOT derivar un número 1–100 de las
estrellas para mostrarlo. La leyenda SHALL mostrar los tramos como rangos numéricos, no como
adjetivos ni como nombres de nivel. Las imágenes cacheadas con tramos anteriores SHALL invalidarse al cambiar los
tramos (versión de la escala).

#### Scenario: Nota detallada
- **WHEN** se ubica una nota de 86
- **THEN** cae en el tramo 81–90 y se muestra el número 86

#### Scenario: Solo estrellas
- **WHEN** se ubica una valoración de 4★ sin nota detallada
- **THEN** cae en el tramo 81–90 y se muestra "4★", sin ningún número 1–100

#### Scenario: Dorado reservado
- **WHEN** se colorean notas de 95 y de 88
- **THEN** ninguna usa un tono dorado: la de 95 lleva el verde intenso de Muy alto y la de 88 el verde de Alto

#### Scenario: Notas bajas separadas
- **WHEN** se colorean notas de 45 y de 15
- **THEN** caen en los tramos 21–50 y 1–20, con colores distintos

#### Scenario: Mismo color que la biblioteca
- **WHEN** se colorea una nota de 72 en una imagen y en `/me/ratings`
- **THEN** las dos usan el color del nivel Medio alto
