# score-levels Specification

## Purpose
Escala de siete niveles del puntaje 1–100 (de Muy alto a Muy bajo) que da color y nombre a la nota en la biblioteca propia
«Mis valoraciones» y, sin los nombres de nivel, color a la escala de la casa de las Láminas y las imágenes para compartir.
Sus rangos siguen las bandas de diez puntos de las estrellas, así que una valoración sin puntaje cae entera en un nivel
sin inventar un número. Vive en un único módulo con su paleta y contraste verificado; el resto de la plataforma no
colorea la nota (`rating-display`).
## Requirements
### Requirement: Siete niveles del puntaje alineados con las estrellas
El sistema SHALL definir en un único módulo una escala de siete niveles para el puntaje 1–100: Muy alto 91–100,
Alto 81–90, Medio alto 71–80, Medio 61–70, Medio bajo 41–60, Bajo 21–40 y Muy bajo 1–20. Los rangos SHALL cubrir
1–100 sin huecos ni solapes, y la banda de 10 puntos de cada valor de estrellas (½★ = 1–10 … 5★ = 91–100) SHALL
caer entera en un único nivel. Los nombres de los niveles SHALL traducirse por idioma y describir el puntaje propio,
no la obra.

#### Scenario: Nivel de un puntaje
- **WHEN** se pide el nivel del puntaje 86
- **THEN** el nivel es Alto (81–90)

#### Scenario: Extremos de los niveles
- **WHEN** se piden los niveles de 1, 20, 21, 40, 41, 60, 61, 70, 71, 80, 81, 90, 91 y 100
- **THEN** son Muy bajo, Muy bajo, Bajo, Bajo, Medio bajo, Medio bajo, Medio, Medio, Medio alto, Medio alto, Alto,
  Alto, Muy alto y Muy alto

#### Scenario: Cada banda de estrellas en un solo nivel
- **WHEN** se recorren los diez valores de estrellas de ½ a 5
- **THEN** todos los puntajes de la banda de cada valor caen en el mismo nivel

### Requirement: Nivel de una valoración sin puntaje
Una valoración sin puntaje detallado SHALL tomar el nivel de la banda de sus estrellas, sin derivar ni mostrar un
número 1–100 para ella.

#### Scenario: Estrellas sin puntaje
- **WHEN** una valoración tiene 5★ y no tiene puntaje
- **THEN** su nivel es Muy alto y no se muestra ningún número de 1 a 100

#### Scenario: Banda baja
- **WHEN** una valoración tiene 1,5★ y no tiene puntaje
- **THEN** su nivel es Bajo

### Requirement: Paleta de niveles con contraste comprobado
Cada nivel SHALL tener un color de fondo y un tono de número; el contraste entre ambos SHALL ser al menos 4,5:1. Los
siete colores de fondo SHALL ser distintos entre sí y solo Muy alto SHALL usar un tono dorado. El color SHALL
reforzar el dato y nunca ser su único portador: toda superficie que colorea un puntaje por nivel SHALL mostrar el
número y, en algún lugar visible de la misma entrada, el nombre del nivel o el rango.

#### Scenario: Contraste del número
- **WHEN** se mide el contraste del número sobre el fondo de cada uno de los siete niveles
- **THEN** todos alcanzan al menos 4,5:1

#### Scenario: Colores distintos
- **WHEN** se comparan los fondos de los siete niveles
- **THEN** no hay dos iguales y solo el de Muy alto es dorado

### Requirement: Dónde se usa la escala de niveles
La escala de niveles SHALL dar color y nombre al puntaje en la biblioteca propia «Mis valoraciones» (`/me/ratings`)
y SHALL ser también la fuente de los tramos y colores de la escala de la casa (`share-images`), que colorea la nota
en las imágenes para compartir y en las Láminas. Los nombres de los niveles SHALL mostrarse solo en la biblioteca
propia: las imágenes y las Láminas muestran rangos numéricos. Ninguna otra superficie SHALL colorear la nota por su
valor.

#### Scenario: Biblioteca propia
- **WHEN** una persona abre `/me/ratings` y tiene un álbum con puntaje 86
- **THEN** ese puntaje se muestra con el color del nivel Alto

#### Scenario: Otra superficie
- **WHEN** la misma valoración se ve en el panel del álbum o en el feed
- **THEN** se muestra con estrellas y `86/100` sin color por nivel

#### Scenario: Imagen compartida
- **WHEN** la persona comparte una lámina con ese álbum y sus notas a la vista
- **THEN** el 86 lleva el mismo color que en `/me/ratings`, y la leyenda dice `81–90`, no «Alto»

